import json
import logging
from dataclasses import replace

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app import config
from app.main import error
from app.transcribe_jobs import (
    CREATE_LIMIT,
    DIRECT_ROUTE_ID,
    MAX_JOB_BYTES,
    add_transcribe_jobs,
)
from sva_contracts import TranscribeJobCreated, TranscribeJobStatus

PATH = "/v1/transcribe/jobs"
BLOB = "https://example.blob.core.windows.net/files/data?sig=synthetic"
BINDING = {"grantId": "33333333-3333-4333-8333-333333333333", "feature": "consultation_stt", "noticeVersion": 1,
           "routeId": DIRECT_ROUTE_ID, "routeVersion": 1}


class World:
    def __init__(self, allow=True, key="synthetic-key"):
        self.sent = []
        app = FastAPI()
        # As in production: no catalogue, no internal token.
        settings = replace(config.load(), allow_external=allow, sarvam_api_key=key, internal_token="", account_origin="")
        add_transcribe_jobs(app, settings, error, transport=httpx.MockTransport(self.handle))
        self.client = TestClient(app)

    def handle(self, request):
        self.sent.append(request)
        path = request.url.path
        if request.url.host == "example.blob.core.windows.net":
            assert "api-subscription-key" not in request.headers
            if request.method == "PUT":
                return httpx.Response(201)
            entries = [{"transcript": "example", "start_time_seconds": 3600, "end_time_seconds": 3601,
                        "speaker_id": "a"}]
            return httpx.Response(200, json={"diarized_transcript": {"entries": entries}, "language_code": "ml-IN"})
        assert request.url.host == "api.sarvam.ai" and request.headers["api-subscription-key"] == "synthetic-key"
        if path.endswith("/upload-files"):
            return httpx.Response(200, json={"upload_urls": {"audio.webm": {"file_url": BLOB}}})
        if path.endswith("/download-files"):
            return httpx.Response(200, json={"download_urls": {"0.json": {"file_url": BLOB}}})
        if path.endswith("/status"):
            return httpx.Response(200, json={"job_state": "Completed",
                                            "job_details": [{"outputs": [{"file_name": "0.json"}]}]})
        if path.endswith("/start"):
            return httpx.Response(200, json={"job_state": "Running"})
        parameters = json.loads(request.content)["job_parameters"]
        assert parameters["with_diarization"] is True and parameters["model"] == "saaras:v4"
        return httpx.Response(200, json={"job_id": "job_1"})

    def post(self, audio=b"synthetic-audio", binding=BINDING, consent=True):
        meta = {"binding": binding, "purpose": "consultation", "sessionId": "22222222-2222-4222-8222-222222222222",
                "localeHint": "ml-IN", "processing": "cloud", "participantAttestation": True,
                "externalProcessingConsent": consent}
        return self.client.post(PATH, files={"audio": ("visit", audio, "audio/webm;codecs=opus")},
                                data={"metadata": json.dumps(meta)})


def test_long_recording_without_a_catalogue(caplog):
    caplog.set_level(logging.DEBUG)
    w = World()
    response = w.post(audio=b"a" * (25 * 1024 * 1024))
    assert response.status_code == 202, response.text
    created = TranscribeJobCreated.model_validate(response.json())
    assert created.meta.routeId == DIRECT_ROUTE_ID and created.meta.processors[0].name == "Sarvam"
    status = w.client.get(f"{PATH}/{created.jobHandle}")
    assert TranscribeJobStatus.model_validate(status.json()).state == "done"
    assert w.client.delete(f"{PATH}/{created.jobHandle}").json() == {"deletion": "not_supported"}
    assert w.client.get(f"{PATH}/{created.jobHandle}x").status_code == 404
    assert "synthetic-key" not in caplog.text


def test_nothing_leaves_without_opt_in_key_consent_or_the_named_route():
    for world, args in [(World(allow=False), {}), (World(key=""), {}), (World(), {"consent": False}),
                        (World(), {"binding": {**BINDING, "routeId": "11111111-1111-4111-8111-111111111111"}})]:
        assert world.post(**args).status_code == 403
        assert not world.sent


def test_size_and_creation_caps():
    w = World()
    assert w.post(audio=b"a" * (MAX_JOB_BYTES + 1)).status_code == 413
    assert not w.sent
    codes = [w.post().status_code for _ in range(CREATE_LIMIT)]
    assert codes == [202] * (CREATE_LIMIT - 1) + [429]
