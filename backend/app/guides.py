"""Cited answers from the bundled corpus, using the local E5 ranker."""

import json
import re
import uuid
from collections.abc import Callable
from functools import cached_property
from pathlib import Path
from typing import Literal

import numpy as np
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from numpy.typing import NDArray
from pydantic import Field

from sva_contracts import (
    GuideAnswerMatch,
    GuideAnswerRequest,
    GuideAnswerResponse,
    GuideCitation,
)
from sva_contracts.models import Strict

from .config import Settings
from .intent import INJECTION, classify, normalize
from .providers.answer_ranker import AnswerRanker, best_match
from .question_matches import MAX_BODY_BYTES, RankerBusy, RankerSlot


class CorpusSource(GuideCitation):
    id: str


class CorpusBlock(Strict):
    id: str
    text: str
    sourceIds: list[str]
    caveat: str | None
    tags: list[str]


class CorpusSection(Strict):
    id: str
    heading: str
    blocks: list[CorpusBlock]


class CorpusGuide(Strict):
    version: Literal[1] = Field(alias="schema")
    id: str
    topic: str
    title: str
    summary: str
    lastVerified: str
    sources: list[CorpusSource]
    sections: list[CorpusSection]


# An explicit scheme name or fraud-reporting request resolves competing
# guides without lowering E5's similarity floor for the individual block.
_NAMED_GUIDES = {
    "pm-jay": r"\bpm[ -]?jay\b|प्रधानमंत्री जन आरोग्य|പ്രധാനമന്ത്രി ജൻ ആരോഗ്യ",
    "ayushman-vay-vandana": r"\bvay[a]? vandana\b|वय वंदना|വയ് വന്ദന",
    "kasp-karunya": r"\bkasp\b|\bkarunya\b|कारुण्य|കാരുണ്യ",
    "abha": r"\babha\b|आभा|അഭാ",
    "esanjeevani": r"\be[ -]?sanjeevani\b|ई[ -]?संजीवनी|ഇ[ -]?സഞ്ജീവനി",
    "report-cyber-fraud-1930": r"\b1930\b|\b(report|complaint)\b.*\b(scam|fraud)\b",
}


_SCHEMES = {"pm-jay", "ayushman-vay-vandana", "kasp-karunya", "abha", "esanjeevani"}
_SCHEME_FACETS = re.compile(
    r"\b(cover\w*|scheme|eligib\w*|age|years?|documents?|paperwork|card|apply|register|registration|"
    r"enrol\w*|beneficiar\w*|hospital\w*|helpline|portal|app|kiosk|checklist|"
    r"telemedicine|consultation|appointment|login)\b|"
    r"उम्र|आयु|साल|पात्रता|कवरेज|दस्तावेज|कार्ड|आवेदन|पंजीकरण|अस्पताल|योजना|"
    r"പ്രായ|വയസ്സ്|അർഹത|രേഖ|കാർഡ്|പരിരക്ഷ|രജിസ്റ്റർ|ആശുപത്രി|പദ്ധതി|ഡോക്ടർ"
)
_CLINICAL_CUES = re.compile(
    r"\b(dose|dosage|blood pressure|bp|blood sugar|blood glucose)\b|"
    r"\b(my|i have) (fever|pain|cough|rash|dizziness|vomiting)\b|"
    r"ഡോസ്|രക്തസമ്മർദ്ദം|खुराक|डोज|ब्लड प्रेशर|ब्लड शुगर"
)


def _named_guides(question: str) -> list[str]:
    return [guide for guide, pattern in _NAMED_GUIDES.items() if re.search(pattern, question)]


def _scheme_question(question: str, guide: str) -> bool:
    name_removed = re.sub(_NAMED_GUIDES[guide], "", question).strip(" ?।.,")
    return (not name_removed or name_removed in {"what is", "tell me about", "क्या है", "എന്താണ്"}
            or bool(_SCHEME_FACETS.search(name_removed)))


class GuideIndex:
    def __init__(self, directory: str, ranker: AnswerRanker):
        self.directory = Path(directory)
        self.ranker = ranker

    @cached_property
    def index(self) -> tuple[list[GuideAnswerMatch], NDArray[np.float64]]:
        rows: list[GuideAnswerMatch] = []
        for path in sorted(self.directory.glob("*.json")):
            if path.name.endswith(".schema.json"):
                continue
            guide = CorpusGuide.model_validate_json(path.read_bytes())
            sources = {source.id: source.model_dump(exclude={"id"}) for source in guide.sources}
            for section in guide.sections:
                for block in section.blocks:
                    rows.append(GuideAnswerMatch.model_validate({
                        "guideId": guide.id, "guideTitle": guide.title, "sectionHeading": section.heading,
                        "blockId": block.id, "text": block.text, "caveat": block.caveat,
                        "lastVerified": guide.lastVerified, "sources": [sources[id] for id in block.sourceIds],
                    }))
        if not rows:
            raise ValueError("Guide corpus unavailable")
        vectors = self.ranker.embed([
            f"passage: {row.guideTitle} - {row.sectionHeading}. {row.text}" for row in rows
        ])
        return rows, vectors

    def match_guide(self, question: str) -> GuideAnswerMatch | None:
        rows, vectors = self.index
        normalized = normalize(question)
        named = _named_guides(normalized)
        scores = (self.ranker.embed([f"query: {question}"])[0] @ vectors.T).tolist()
        # Compare only the strongest block from each guide for the lead threshold.
        strongest: dict[str, int] = {}
        for index, row in enumerate(rows):
            previous = strongest.get(row.guideId)
            if previous is None or scores[index] > scores[previous]:
                strongest[row.guideId] = index
        if len(named) == 1:
            candidates = [strongest[named[0]]] if named[0] in strongest else []
        else:
            candidates = list(strongest.values())
        selected = best_match(scores, candidates) if candidates else None
        return rows[selected] if selected is not None else None


def _can_lookup(question: str) -> bool:
    intent = classify(question)
    normalized = normalize(question)
    named = _named_guides(normalized)
    if len(named) == 1 and named[0] in _SCHEMES and not _scheme_question(normalized, named[0]):
        return False
    return (
        intent["intent"] == "UNSUPPORTED"
        and intent["slots"]["reason"] == "unrecognized"
        and not _CLINICAL_CUES.search(normalized)
        and not any(re.search(pattern, normalized) for pattern in INJECTION)
    )


def _response(answer: GuideAnswerMatch | None) -> GuideAnswerResponse:
    return GuideAnswerResponse(
        schemaVersion="1.0", requestId=str(uuid.uuid4()),
        status="answered" if answer is not None else "out_of_corpus",
        answer=answer, processingPlace="sva_server",
    )


def add_guides_route(
    app: FastAPI, settings: Settings, ranker: AnswerRanker, slot: RankerSlot, error: Callable[..., JSONResponse],
) -> None:
    index = GuideIndex(settings.guides_dir, ranker)

    @app.post("/v1/guides/answer")
    async def guides_answer(request: Request) -> JSONResponse:
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return error("UNSUPPORTED_MEDIA", "Send JSON.", 415)
        body = bytearray()
        async for chunk in request.stream():
            if len(body) + len(chunk) > MAX_BODY_BYTES:
                return error("INVALID_INPUT", "Request is too long.", 413)
            body.extend(chunk)
        try:
            parsed = GuideAnswerRequest.model_validate(json.loads(body))
        except (ValueError, RecursionError):
            return error("INVALID_INPUT", "Request was not valid.", 422)
        question = parsed.question.strip()
        if not question:
            return error("INVALID_INPUT", "Request was not valid.", 422)
        if not _can_lookup(question):
            result = _response(None)
        else:
            try:
                result = await slot.run(lambda: _response(index.match_guide(question)))
            except RankerBusy:
                return error("BUSY", "Another question is being checked. Try again shortly.", 429, True)
            except TimeoutError:
                return error("PROVIDER_TIMEOUT", "Checking the guide took too long.", 504, True)
            if result is None:
                return error("PROVIDER_UNAVAILABLE", "Guide lookup is unavailable.", 503, True)
        return JSONResponse(result.model_dump(), headers={"Cache-Control": "no-store"})
