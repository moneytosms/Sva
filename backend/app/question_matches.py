"""Local consultation answer suggestions, with no writes or speaker inference."""

import asyncio
import json
from collections.abc import Callable

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

from sva_contracts import QuestionMatchesRequest

from .providers.answer_ranker import AnswerRanker

MAX_BODY_BYTES = 256 * 1024
MATCH_TIMEOUT_SECONDS = 20
# The consultation screen asks for suggestions and a visit summary at almost the same moment, so a
# second request waits its turn instead of failing. The app gives up after 3 to 6 s, so the wait stays
# short; only a long queue answers BUSY.
QUEUE_SECONDS = 3


class RankerBusy(Exception):
    pass


class RankerSlot:
    """Keep one E5 job in flight even if its HTTP request goes away."""

    def __init__(self) -> None:
        self._lock = asyncio.Lock()

    async def run[T](self, work: Callable[[], T]) -> T | None:
        try:
            await asyncio.wait_for(self._lock.acquire(), QUEUE_SECONDS)
        except TimeoutError:
            raise RankerBusy from None

        async def execute() -> T | None:
            try:
                return await asyncio.to_thread(work)
            except Exception:
                # Provider exceptions may include question or transcript text.
                return None
            finally:
                self._lock.release()

        job = asyncio.create_task(execute())
        return await asyncio.wait_for(asyncio.shield(job), MATCH_TIMEOUT_SECONDS)


def add_question_matches_route(
    app: FastAPI, ranker: AnswerRanker, slot: RankerSlot, error: Callable[..., JSONResponse],
) -> None:
    @app.post("/v1/question-matches")
    async def question_matches(request: Request) -> JSONResponse:
        if request.headers.get("content-type", "").split(";")[0].strip() != "application/json":
            return error("UNSUPPORTED_MEDIA", "Send JSON.", 415)
        body = bytearray()
        async for chunk in request.stream():
            if len(body) + len(chunk) > MAX_BODY_BYTES:
                return error("INVALID_INPUT", "The transcript is too long to check at once.", 413)
            body.extend(chunk)
        try:
            parsed = QuestionMatchesRequest.model_validate(json.loads(body))
        except (ValueError, RecursionError):
            return error("INVALID_INPUT", "Request was not valid.", 422)

        try:
            result = await slot.run(lambda: ranker.match(parsed))
        except RankerBusy:
            return error("BUSY", "Another consultation is being checked. Try again shortly.", 429, True)
        except TimeoutError:
            return error("PROVIDER_TIMEOUT", "Checking the questions took too long.", 504, True)
        if result is None:
            return error("PROVIDER_UNAVAILABLE", "Matching is unavailable.", 503, True)
        return JSONResponse(result.model_dump(), headers={"Cache-Control": "no-store"})
