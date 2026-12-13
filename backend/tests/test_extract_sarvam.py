import json
import uuid
from dataclasses import replace

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import config
from app.extract import add_extract_route
from app.main import error
from app.providers.rules import RulesExtractor
from app.providers.sarvam_extract import build
from sva_contracts import ExtractRequest, ExtractResponse

CONSENT = {"x-sva-external-consent": "true"}
DOCTOR = ("Take metformin 500 mg, one tablet twice daily after food. "
          "Take amlodipine 5 mg once a day. Walk every evening. Come back in two weeks. Get a blood sugar test.")
PATIENT = "Can I still eat rice? My cousin takes insulin."
CHAT = "Did you watch the match?"


def ids(n):
    return str(uuid.UUID(int=n, version=4))


D, P, C = ids(1), ids(2), ids(3)


def request(*texts):
    rows = texts or ((D, DOCTOR, "doctor"), (P, PATIENT, "patient"), (C, CHAT, "unknown"))
    return {"sessionId": ids(9), "revision": 2, "locale": "en-IN", "sessionLocalDate": "2026-12-13",
            "timezone": "Asia/Kolkata", "segments": [
                {"id": i, "text": text, "startMs": None, "endMs": None, "speaker": speaker,
                 "attributionSource": "none" if speaker == "unknown" else "user_labeled"} for i, text, speaker in rows]}


def med(segment, name, **over):
    row = dict.fromkeys(["strength", "dose", "frequencyQuote", "frequency", "weekdayQuote", "weekday", "mealQuote",
                         "mealRelation", "meal", "timeQuote", "startQuote"], "")
    return {"segmentId": segment, "name": name, **row, **over}


def reply(**over):
    return {"medicines": [], "followUps": [], "tests": [], "advice": [], "questions": [],
            "offTopicSegmentIds": [], **over}


FULL = reply(
    medicines=[
        med(D, "metformin", strength="500 mg", dose="one tablet", frequencyQuote="twice daily", frequency="twice_daily",
            mealQuote="after food", mealRelation="after", meal="food"),
        med(D, "amlodipine", strength="5 mg", dose="one tablet", frequencyQuote="once a day", frequency="daily"),
        med(D, "aspirin"),
        med(P, "insulin"),
    ],
    followUps=[{"segmentId": D, "dateQuote": "in two weeks", "timeQuote": "", "facilityQuote": ""}],
    tests=[{"segmentId": D, "testQuote": "blood sugar test", "frequencyQuote": "", "whenQuote": "", "frequency": ""}],
    advice=[{"segmentId": D, "quote": "Walk every evening"}, {"segmentId": D, "quote": "Rest for a week"},
            {"segmentId": P, "quote": "eat rice"}],
    questions=[{"segmentId": P, "quote": "Can I still eat rice?"}],
    offTopicSegmentIds=[C, D, "nope"],
)


def test_build_keeps_only_what_was_said():
    out = build(FULL, ExtractRequest.model_validate(request()))
    meds = [c for c in out.candidates if c.kind == "medication"]
    assert [m.name.value for m in meds] == ["metformin", "amlodipine"]
    metformin, amlodipine = meds
    assert metformin.strength.value.value == 500 and metformin.dose.value.unit == "tablet"
    assert metformin.frequency.value == "twice_daily" and metformin.mealTiming.value.relation == "after"
    # "one tablet" belongs to metformin only; amlodipine cannot borrow it.
    assert amlodipine.dose.status == "missing" and amlodipine.strength.value.value == 5
    follow, = [c for c in out.candidates if c.kind == "follow_up"]
    assert follow.date.value == "2026-12-27" and follow.time.status == "missing"
    task, = [c for c in out.candidates if c.kind == "measurement_task"]
    assert task.metric.value == "blood sugar test"
    assert [a.quote for a in out.advice] == ["Walk every evening"]
    assert [q.text for q in out.questions] == ["Can I still eat rice?"]
    assert out.offTopicSegmentIds == [C]
    texts = {s["id"]: s["text"] for s in request()["segments"]}
    for c in out.candidates:
        for key, value in c:
            if key not in ("id", "kind", "uncertainty") and (e := value.evidence):
                assert texts[e.segmentId][e.startChar:e.endChar] == e.quote and e.revision == 2


@pytest.mark.parametrize("text,dropped", [
    ("Stop taking metformin 500 mg.", True),
    ("If it hurts, take metformin 500 mg.", True),
    ("Should I take metformin 500 mg?", True),
    ("Maybe take metformin 500 mg.", False),
])
def test_stopped_conditional_and_hedged(text, dropped):
    out = build(reply(medicines=[med(D, "metformin", strength="500 mg")]),
                ExtractRequest.model_validate(request((D, text, "doctor"))))
    assert (not out.candidates) == dropped
    if not dropped:
        assert out.candidates[0].strength.status == "ambiguous" and out.candidates[0].strength.value is None


def test_amounts_and_times_are_read_from_the_words_never_from_the_model():
    text = "Take metformin, the usual strength, every morning."
    out = build(reply(medicines=[med(D, "metformin", strength="the usual strength", timeQuote="every morning")]),
                ExtractRequest.model_validate(request((D, text, "unknown"))))
    proposal, = out.candidates
    assert proposal.strength.status == "ambiguous" and proposal.explicitTimes.value is None
    assert "SPEAKER_UNKNOWN" in proposal.uncertainty


def test_malayalam_amounts():
    text = "മെറ്റ്ഫോർമിൻ 500 മില്ലിഗ്രാം ദിവസവും കഴിക്കണം."
    out = build(reply(medicines=[med(D, "മെറ്റ്ഫോർമിൻ", strength="500 മില്ലിഗ്രാം", frequencyQuote="ദിവസവും")]),
                ExtractRequest.model_validate(request((D, text, "doctor"))))
    proposal, = out.candidates
    assert proposal.strength.value.unit == "mg" and proposal.frequency.value == "daily"


def api(handler=None, *, allow=True, key="synthetic-key"):
    sent = []

    def handle(req):
        sent.append(req)
        return handler(req) if handler else httpx.Response(200, json={"choices": [{"message": {
            "content": json.dumps(FULL)}}]})

    app = FastAPI()
    add_extract_route(app, replace(config.load(), allow_external=allow, sarvam_api_key=key), RulesExtractor(), error,
                      transport=httpx.MockTransport(handle))
    return TestClient(app), sent


def test_consented_request_uses_sarvam():
    client, sent = api()
    response = client.post("/v1/extract", json=request(), headers=CONSENT)
    body = ExtractResponse.model_validate(response.json())
    assert response.status_code == 200 and body.mode == "llm" and body.advice
    provider, = sent
    assert provider.headers["authorization"] == "Bearer synthetic-key"
    payload = json.loads(provider.content)
    assert payload["model"] == "sarvam-105b" and payload["response_format"]["json_schema"]["strict"]
    assert [s["speaker"] for s in json.loads(payload["messages"][1]["content"])["segments"]] == [
        "doctor", "patient", "unknown"]


@pytest.mark.parametrize("headers,settings", [({}, {}), (CONSENT, {"allow": False}), (CONSENT, {"key": ""})])
def test_without_consent_or_operator_opt_in_nothing_leaves(headers, settings):
    client, sent = api(**settings)
    body = client.post("/v1/extract", json=request(), headers=headers).json()
    assert body["mode"] == "rules" and not sent
    # Clients built before the new fields reject unknown keys.
    assert not {"advice", "questions", "offTopicSegmentIds"} & set(body)


def timeout(req):
    raise httpx.ReadTimeout("slow")


@pytest.mark.parametrize("handler,reason", [
    (lambda r: httpx.Response(402), "credits"),
    (lambda r: httpx.Response(500), "provider"),
    (lambda r: httpx.Response(200, json={"choices": [{"message": {"content": "not json"}}]}), "provider"),
    (timeout, "timeout"),
])
def test_provider_failure_falls_back_to_rules(handler, reason):
    client, _ = api(handler)
    response = client.post("/v1/extract", json=request(), headers=CONSENT)
    assert response.status_code == 200 and response.json()["mode"] == "rules"
    assert response.headers["x-sva-extract-fallback"] == reason
