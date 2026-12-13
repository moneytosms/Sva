import base64
import json
import logging
from dataclasses import replace

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import config
from app.main import error
from app.routed.registry import BATCH
from app.transcribe_jobs import Grant, add_transcribe_jobs
from sva_contracts import ConsentBinding, TranscribeJobCreated, TranscribeJobStatus

PATH = "/v1/transcribe/jobs"
RID = "11111111-1111-4111-8111-111111111111"
SESSION = "22222222-2222-4222-8222-222222222222"
BINDING = ConsentBinding(grantId="33333333-3333-4333-8333-333333333333", feature="consultation_stt",
                         noticeVersion=1, routeId=RID, routeVersion=1)
AUDIO = b"synthetic-audio-only"
BLOB = "https://example.blob.core.windows.net/files/data?sig=synthetic"
CATALOGUE = {
    "catalogue": {"schemaVersion": "1.0", "catalogueVersion": 1, "routes": [{
        "routeId": RID, "version": 1, "capability": "stt_long", "label": "Example",
        "processors": [{"name": "Sarvam", "role": "model_provider", "region": None}],
        "locales": ["en-IN"], "maxPayloadBytes": 1000, "timeoutMs": 5000,
        "retention": "temporary", "training": "no", "availability": "available",
    }]},
    "secrets": [{"routeId": RID, "version": 1, "kind": "sarvam", "baseUrl": "https://provider.test",
                 "model": "saaras:v4", "upstream": None, "key": "synthetic-key"}],
}


class World:
    def __init__(self, resolver=True, token="synthetic-token"):
        self.grant = Grant("profile", SESSION, BINDING, True)
        self.now = 1800000000
        self.sent = []
        self.blob = BLOB
        self.revoke_on = ""
        self.state = "Completed"
        app = FastAPI()
        settings = replace(config.load(), allow_external=True, account_origin="http://account.test",
                           internal_token=token)
        add_transcribe_jobs(app, settings, error, transport=httpx.MockTransport(self.handle),
                            resolve=self.resolve if resolver else None, clock=lambda: self.now)
        self.client = TestClient(app)

    async def resolve(self, request, binding):
        return self.grant

    def handle(self, request):
        self.sent.append(request)
        path = request.url.path
        if self.revoke_on == path:
            self.grant = replace(self.grant, active=False)
        if request.url.host == "account.test":
            return httpx.Response(200, json=CATALOGUE)
        if request.url.host == "example.blob.core.windows.net":
            assert "api-subscription-key" not in request.headers and "authorization" not in request.headers
            if request.method == "PUT":
                assert request.content == AUDIO
                return httpx.Response(201)
            entries = [{"transcript": "example", "start_time_seconds": n, "end_time_seconds": n + 0.5,
                        "speaker_id": speaker} for n, speaker in enumerate(["x", "y", "x"])]
            return httpx.Response(200, json={"diarized_transcript": {"entries": entries}, "language_code": "en-IN"})
        assert request.url.host == "provider.test"
        assert request.headers["api-subscription-key"] == "synthetic-key"
        if path.endswith("/upload-files"):
            return httpx.Response(200, json={"upload_urls": {"audio.wav": {"file_url": self.blob}}})
        if path.endswith("/download-files"):
            assert json.loads(request.content)["files"] == ["0.json"]
            return httpx.Response(200, json={"download_urls": {"0.json": {"file_url": BLOB}}})
        if path.endswith("/status"):
            return httpx.Response(200, json={"job_state": self.state,
                                            "job_details": [{"outputs": [{"file_name": "0.json"}]}]})
        if path.endswith("/start"):
            return httpx.Response(200, json={"job_state": "Running"})
        assert path == "/speech-to-text/job/v1"
        assert json.loads(request.content)["job_parameters"]["with_diarization"] is True
        return httpx.Response(200, json={"job_id": "job_1"})

    def post(self, **changes):
        meta = {"binding": BINDING.model_dump(), "purpose": "consultation", "sessionId": SESSION, "localeHint": "en-IN",
                "processing": "cloud", "participantAttestation": True, "externalProcessingConsent": True, **changes}
        return self.client.post(PATH, files={"audio": ("example.wav", AUDIO, "audio/wav")},
                                data={"metadata": json.dumps(meta)})

    def create(self):
        response = self.post()
        assert response.status_code == 202
        return PATH + "/" + TranscribeJobCreated.model_validate(response.json()).jobHandle


@pytest.mark.parametrize("changes", [{"binding": None}, {"binding": {**BINDING.model_dump(), "feature": "intent"}},
                                     {"participantAttestation": False}, {"externalProcessingConsent": False}])
def test_consent(changes):
    w = World()
    response = w.post(**changes)
    assert response.status_code == 403 and response.json()["error"]["code"] == "CONSENT_REQUIRED"
    assert not w.sent


def test_absent_authority_denies():
    w = World(resolver=False)
    assert w.post().status_code == 403
    assert not w.sent


def test_tamper_and_expiry():
    w = World()
    path = w.create()
    w.sent.clear()
    for bad in (path + "a", path[:-3], path + "=", PATH + "/a.b"):
        assert w.client.get(bad).status_code == 404
    w.now += 86401
    assert w.client.get(path).status_code == 404
    assert not w.sent


def test_poll_and_turns(caplog):
    w = World()
    path = w.create()
    w.state = "Running"
    assert w.client.get(path).json()["state"] == "running"
    w.state = "Completed"
    response = w.client.get(path)
    assert response.headers["cache-control"] == "no-store"
    status = TranscribeJobStatus.model_validate(response.json())
    assert status.state == "done" and [turn.turn for turn in status.turns] == [0, 1, 0]
    assert all(s.speaker == "unknown" and s.attributionSource == "none" for s in status.transcript.segments)
    assert status.transcript.segments[1].startMs == 1000
    assert AUDIO.decode() not in caplog.text and "sig=synthetic" not in caplog.text


def test_revoke_before_upload_and_after_result():
    w = World()
    w.revoke_on = "/speech-to-text/job/v1/upload-files"
    assert w.post().status_code == 403
    assert all(r.method != "PUT" for r in w.sent)
    w = World()
    path = w.create()
    w.revoke_on = "/files/data"
    assert w.client.get(path).status_code == 403


def test_deletion_authority(monkeypatch):
    w = World()
    path = w.create()
    w.grant = replace(w.grant, active=False)
    assert w.client.get(path).status_code == 403
    response = w.client.delete(path)
    assert response.json()["deletion"] == "not_supported"
    calls = []

    async def cancel(self, job):
        calls.append(("cancel", job))
        return True

    async def delete(self, job):
        calls.append(("delete", job))
        return True

    monkeypatch.setattr(BATCH["sarvam_batch"], "cancel", cancel)
    monkeypatch.setattr(BATCH["sarvam_batch"], "delete", delete)
    assert w.client.delete(path).json()["deletion"] == "requested"
    w.grant = replace(w.grant, profile="other")
    assert w.client.delete(path).status_code == 403
    assert calls == [("cancel", "job_1"), ("delete", "job_1")]


def test_unsigned_storage_destination():
    w = World()
    w.blob = "https://other.test/upload"
    assert w.post().status_code == 503
    assert all(r.method != "PUT" for r in w.sent)


def test_nothing_sensitive_logged_at_any_level(caplog):
    caplog.set_level(logging.DEBUG)
    w = World()
    path = w.create()
    w.client.get(path)
    w.client.delete(path)
    for secret in (AUDIO.decode(), "sig=synthetic", "synthetic-key", "synthetic-token", "example"):
        assert secret not in caplog.text


def test_handle_is_stateless_and_bound_to_the_signing_key():
    w = World()
    path = w.create()
    # A fresh process with the same internal token accepts the handle: nothing is kept server side.
    other = World()
    assert other.client.get(path).json()["state"] == "done"
    rotated = World(token="another-synthetic-token")
    assert rotated.client.get(path).status_code == 404
    assert not rotated.sent


def test_payload_tampering_without_resigning_is_rejected():
    w = World()
    path = w.create()
    payload, _, signature = path.rsplit("/", 1)[1].partition(".")
    body = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
    for change in ({"providerJobId": "job_2"}, {"exp": body["exp"] + 86400}):
        forged = base64.urlsafe_b64encode(json.dumps({**body, **change}).encode()).rstrip(b"=").decode()
        w.sent.clear()
        assert w.client.get(PATH + "/" + forged + "." + signature).status_code == 404
        assert not w.sent


def test_cancel_unsupported_still_requests_deletion(monkeypatch):
    w = World()
    path = w.create()
    calls = []

    async def cancel(self, job):
        calls.append("cancel")
        return False

    async def delete(self, job):
        calls.append("delete")
        return True

    monkeypatch.setattr(BATCH["sarvam_batch"], "cancel", cancel)
    monkeypatch.setattr(BATCH["sarvam_batch"], "delete", delete)
    response = w.client.delete(path)
    assert response.status_code == 202 and response.json() == {"deletion": "requested"}
    assert calls == ["cancel", "delete"]
