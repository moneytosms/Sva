import asyncio
import base64
import io
import json
import shutil
import time
import uuid
import wave
from time import monotonic
from types import SimpleNamespace

import httpx
import pytest
from fastapi.testclient import TestClient

import app.main as main
from app.config import Settings
from app.providers import cloud as cloud_mod
from app.providers import whisper
from app.providers.sarvam import SarvamSTT
from app.providers.whisper import SpeechFailure

SECRET = "sk-test-not-a-real-key"
USER_KEY = "sk-user-not-a-real-key"


def wav(seconds: float) -> bytes:
    output = io.BytesIO()
    with wave.open(output, "wb") as audio:
        audio.setparams((1, 2, 16_000, 0, "NONE", "not compressed"))
        audio.writeframes(b"\x00\x01" * int(16_000 * seconds))
    return output.getvalue()


def metadata(processing="cloud", consent=True, hint=None, purpose="command", attested=False):
    return json.dumps({
        "purpose": purpose, "sessionId": str(uuid.uuid4()), "localeHint": hint, "processing": processing,
        "participantAttestation": attested, "externalProcessingConsent": consent,
    })


class LocalModel:
    def transcribe(self, audio, **options):
        segment = SimpleNamespace(text=" local words", start=0.0, end=0.5, avg_logprob=-0.5)
        return iter([segment]), SimpleNamespace(language="en", language_probability=0.9)


def client_for(tmp_path, monkeypatch, handler=None, *, allow=True, key=SECRET, user_keys=False, **extra):
    seen = []

    def recording(request):
        seen.append(request)
        return handler(request) if handler else httpx.Response(200, json={"transcript": "", "language_code": None})

    transport = httpx.MockTransport(recording)
    real = cloud_mod.build_cloud
    monkeypatch.setattr(main, "build_cloud", lambda s, k="": real(s, k, transport=transport))
    monkeypatch.setattr(whisper, "_load_model", lambda path: LocalModel())
    settings = Settings("local", "local", "rules", allow, str(tmp_path), sarvam_api_key=key, allow_user_provider_keys=user_keys, **extra)
    return TestClient(main.create_app(settings)), seen


def wait_ready(client):
    """Call inside `with client:` so the lifespan loads the fake local Whisper model first."""
    for _ in range(500):
        if client.get("/health").json()["stt"]["state"] == "ready":
            return
        time.sleep(0.01)
    raise AssertionError("local model did not load")


def post(client, meta, audio=None, headers=None):
    return client.post("/v1/transcribe", data={"metadata": meta}, headers=headers or {},
                       files={"audio": ("clip.wav", audio or wav(1), "audio/wav")})


def test_cloud_without_consent_is_forbidden(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch)
    response = post(client, metadata(consent=False))
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "CONSENT_REQUIRED"
    assert seen == []


def test_cloud_transcribes_with_hinted_language(tmp_path, monkeypatch):
    def handler(request):
        assert request.headers["api-subscription-key"] == SECRET
        assert b'name="language_code"' in request.content and b"ml-IN" in request.content
        return httpx.Response(200, json={"request_id": "r", "transcript": "മരുന്ന് കഴിച്ചോ", "language_code": "ml-IN"})

    client, seen = client_for(tmp_path, monkeypatch, handler)
    response = post(client, metadata(hint="ml-IN"))
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["source"] == "cloud"
    assert body["localeDetected"] is None
    assert body["segments"][0]["text"] == "മരുന്ന് കഴിച്ചോ"
    assert body["segments"][0]["speaker"] == "unknown"
    assert len(seen) == 1


def test_cloud_detects_locale_without_hint(tmp_path, monkeypatch):
    def handler(request):
        assert b"unknown" in request.content
        return httpx.Response(200, json={"transcript": "namaste", "language_code": "hi-IN"})

    client, _ = client_for(tmp_path, monkeypatch, handler)
    body = post(client, metadata()).json()
    assert body["localeDetected"] == "hi-IN"
    assert body["warnings"] == []


def test_byo_key_header_replaces_missing_server_key(tmp_path, monkeypatch):
    def handler(request):
        assert request.headers["api-subscription-key"] == USER_KEY
        return httpx.Response(200, json={"transcript": "hello", "language_code": "en-IN"})

    client, seen = client_for(tmp_path, monkeypatch, handler, key="", user_keys=True)
    response = post(client, metadata(hint="en-IN"), headers={"X-Sarvam-Key": USER_KEY})
    assert response.status_code == 200, response.text
    assert response.json()["source"] == "cloud"
    assert len(seen) == 1


@pytest.mark.parametrize("bad", ["bad key with space", "k" * 201])
def test_invalid_key_header_is_rejected_without_echo(tmp_path, monkeypatch, bad):
    client, seen = client_for(tmp_path, monkeypatch, user_keys=True)
    response = post(client, metadata(), headers={"X-Sarvam-Key": bad})
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "INVALID_INPUT"
    assert bad not in response.text
    assert seen == []


@pytest.mark.parametrize("status", [401, 402, 403, 429, 503])
def test_cloud_failure_falls_back_to_local(tmp_path, monkeypatch, status):
    def handler(request):
        return httpx.Response(status, json={"error": {"code": "insufficient_quota_error", "message": f"bad {SECRET}"}})

    client, seen = client_for(tmp_path, monkeypatch, handler)
    with client:
        wait_ready(client)
        response = post(client, metadata())
    assert response.status_code == 200, response.text
    assert response.json()["source"] == "local"
    assert SECRET not in response.text
    assert len(seen) == 1


def test_no_key_uses_local_without_calling_sarvam(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, key="")
    with client:
        wait_ready(client)
        response = post(client, metadata())
    assert response.status_code == 200, response.text
    assert response.json()["source"] == "local"
    assert seen == []


def test_cloud_without_allow_uses_local(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, allow=False)
    with client:
        wait_ready(client)
        response = post(client, metadata())
    assert response.json()["source"] == "local"
    assert seen == []


def test_empty_transcript_is_no_speech(tmp_path, monkeypatch):
    client, _ = client_for(tmp_path, monkeypatch, lambda r: httpx.Response(200, json={"transcript": "  ", "language_code": "en-IN"}))
    response = post(client, metadata(hint="en-IN"))
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "NO_SPEECH"


def test_long_clip_is_split_into_chunks_with_offsets(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, lambda r: httpx.Response(200, json={"transcript": "ok", "language_code": "en-IN"}))
    response = post(client, metadata(purpose="consultation", attested=True), wav(45))
    assert response.status_code == 200, response.text
    assert len(seen) == 2
    assert [(s["startMs"], s["endMs"]) for s in response.json()["segments"]] == [(0, 29_000), (29_000, 45_000)]


def test_local_default_is_unchanged(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, allow=False, key="")
    assert client.get("/v1/capabilities").json()["externalProvidersAllowed"] is False
    response = post(client, metadata())
    assert response.status_code == 503
    assert seen == []


@pytest.mark.parametrize(("allow", "key", "expected"), [(True, SECRET, True), (False, SECRET, False), (True, "", True), (False, "", False)])
def test_capabilities_flag_follows_allow_external(tmp_path, monkeypatch, allow, key, expected):
    client, _ = client_for(tmp_path, monkeypatch, allow=allow, key=key)
    body = client.get("/v1/capabilities").json()
    assert body["externalProvidersAllowed"] is expected
    assert body["stt"]["status"]["mode"] == "local"


def test_settings_repr_hides_key():
    assert SECRET not in repr(Settings("local", "local", "rules", True, "/x", sarvam_api_key=SECRET))


def speak_wav() -> str:
    pcm = b"\x00\x00" * 100
    header = b"RIFF" + (36 + len(pcm)).to_bytes(4, "little") + b"WAVEfmt " + bytes(20) + b"data" + len(pcm).to_bytes(4, "little")
    return base64.b64encode(header + pcm).decode()


SPEAK = {"text": "Take your medicine.", "locale": "hi-IN"}
CONSENT = {"X-Sva-External-Consent": "true"}


def test_speak_without_consent_never_calls_sarvam(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch)
    response = client.post("/v1/speak", json=SPEAK, headers={"X-Sarvam-Key": USER_KEY})
    assert seen == []
    assert response.headers.get("X-Sva-Voice") != "sarvam"


def test_speak_with_consent_returns_sarvam_wav(tmp_path, monkeypatch):
    def handler(request):
        assert request.url == "https://api.sarvam.ai/text-to-speech"
        assert request.headers["api-subscription-key"] == USER_KEY
        payload = json.loads(request.content)
        assert payload["language_code"] == "hi-IN" and payload["model"] == "bulbul:v4-flash"
        assert "speaker" not in payload
        return httpx.Response(200, json={"request_id": "r", "audios": [speak_wav()]})

    client, seen = client_for(tmp_path, monkeypatch, handler, key="", user_keys=True)
    response = client.post("/v1/speak", json=SPEAK, headers={**CONSENT, "X-Sarvam-Key": USER_KEY})
    assert response.status_code == 200, response.text
    assert response.headers["X-Sva-Voice"] == "sarvam"
    assert response.headers["Cache-Control"] == "no-store"
    assert response.content[:4] == b"RIFF" and response.content[8:12] == b"WAVE"
    assert len(seen) == 1


@pytest.mark.parametrize("reply", [httpx.Response(402), httpx.Response(200, json={"audios": ["bm90IHdhdg=="]})])
def test_sarvam_speech_failure_falls_back_to_espeak(tmp_path, monkeypatch, reply):
    client, seen = client_for(tmp_path, monkeypatch, lambda r: reply)
    response = client.post("/v1/speak", json=SPEAK, headers=CONSENT)
    assert len(seen) == 1
    assert SECRET not in response.text
    assert response.headers.get("X-Sva-Voice") != "sarvam"


@pytest.mark.skipif(shutil.which("espeak-ng") is None, reason="real eSpeak NG not installed (runs in the API image)")
def test_sarvam_failure_speaks_with_espeak(tmp_path, monkeypatch):
    client, _ = client_for(tmp_path, monkeypatch, lambda r: httpx.Response(403), key=SECRET)
    response = client.post("/v1/speak", json=SPEAK, headers=CONSENT)
    assert response.status_code == 200, response.text
    assert response.headers["X-Sva-Voice"] == "espeak"
    assert response.content[:4] == b"RIFF"


@pytest.mark.parametrize(("hint", "mode"), [("ml-IN", "codemix"), ("hi-IN", "codemix"), ("en-IN", "transcribe"), (None, "transcribe")])
def test_stt_mode_follows_the_locale_hint(tmp_path, monkeypatch, hint, mode):
    def handler(request):
        assert f'name="mode"\r\n\r\n{mode}\r\n'.encode() in request.content
        assert b'name="model"\r\n\r\nsaaras:v4' in request.content
        return httpx.Response(200, json={"transcript": "ok", "language_code": hint or "en-IN"})

    client, seen = client_for(tmp_path, monkeypatch, handler)
    assert post(client, metadata(hint=hint)).status_code == 200
    assert len(seen) == 1


@pytest.mark.parametrize("status", [401, 403, 429, 500])
def test_sarvam_provider_failures_map_to_unavailable_without_vendor_text(status):
    transport = httpx.MockTransport(lambda r: httpx.Response(status, text=f"bad {SECRET}"))
    with pytest.raises(SpeechFailure) as info:
        asyncio.run(SarvamSTT(SECRET, transport).transcribe(wav(1), "audio/wav", 30, "hi-IN", monotonic() + 30))
    assert info.value.code == "PROVIDER_UNAVAILABLE" and SECRET not in str(info.value)


@pytest.mark.parametrize("reply", [httpx.Response(200, text="nope"), httpx.Response(200, json={"transcript": 5}), httpx.Response(200, json={})])
def test_sarvam_malformed_stt_reply_falls_back_to_local(tmp_path, monkeypatch, reply):
    client, seen = client_for(tmp_path, monkeypatch, lambda r: reply)
    with client:
        wait_ready(client)
        response = post(client, metadata())
    assert response.json()["source"] == "local"
    assert len(seen) == 1


def test_user_key_header_is_ignored_when_user_keys_are_off(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, key="")
    with client:
        wait_ready(client)
        response = post(client, metadata(), headers={"X-Sarvam-Key": USER_KEY})
    assert response.json()["source"] == "local"
    assert seen == []
    assert USER_KEY not in response.text


def test_user_key_header_never_replaces_the_server_key_when_off(tmp_path, monkeypatch):
    def handler(request):
        assert request.headers["api-subscription-key"] == SECRET
        return httpx.Response(200, json={"transcript": "hello", "language_code": "en-IN"})

    client, seen = client_for(tmp_path, monkeypatch, handler)
    assert post(client, metadata(hint="en-IN"), headers={"X-Sarvam-Key": USER_KEY}).status_code == 200
    assert len(seen) == 1


def test_invalid_user_key_is_ignored_not_rejected_when_user_keys_are_off(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, lambda r: httpx.Response(200, json={"transcript": "hi", "language_code": "en-IN"}))
    response = post(client, metadata(hint="en-IN"), headers={"X-Sarvam-Key": "bad key"})
    assert response.status_code == 200
    assert "bad key" not in response.text


AZ_KEY = "az-test-not-a-real-key"
AZURE = {"cloud_speech_provider": "azure", "azure_speech_key": AZ_KEY, "azure_speech_region": "centralindia"}


def test_user_keys_never_apply_to_azure(tmp_path, monkeypatch):
    def handler(request):
        assert request.headers["ocp-apim-subscription-key"] == AZ_KEY
        return httpx.Response(200, json={"RecognitionStatus": "Success", "DisplayText": "hello"})

    client, seen = client_for(tmp_path, monkeypatch, handler, user_keys=True, **AZURE)
    response = post(client, metadata(hint="en-IN"), headers={"X-Sarvam-Key": USER_KEY})
    assert response.status_code == 200 and response.json()["source"] == "cloud"
    assert len(seen) == 1 and seen[0].url.host == "centralindia.stt.speech.microsoft.com"


def test_azure_voice_label_and_consent_gate(tmp_path, monkeypatch):
    def handler(request):
        assert request.url.host == "centralindia.tts.speech.microsoft.com"
        return httpx.Response(200, content=base64.b64decode(speak_wav()))

    client, seen = client_for(tmp_path, monkeypatch, handler, key="", **AZURE)
    assert client.post("/v1/speak", json=SPEAK).headers.get("X-Sva-Voice") != "azure"
    assert seen == []
    response = client.post("/v1/speak", json=SPEAK, headers=CONSENT)
    assert response.status_code == 200, response.text
    assert response.headers["X-Sva-Voice"] == "azure"
    assert len(seen) == 1


@pytest.mark.parametrize("status", [403, 429, 503])
def test_azure_quota_or_outage_speaks_locally_and_says_so(tmp_path, monkeypatch, status):
    client, seen = client_for(tmp_path, monkeypatch, lambda r: httpx.Response(status, text=AZ_KEY), key="", **AZURE)
    response = client.post("/v1/speak", json=SPEAK, headers=CONSENT)
    assert len(seen) == 1
    assert response.headers.get("X-Sva-Voice") != "azure"
    assert AZ_KEY not in response.text and "centralindia" not in response.text


@pytest.mark.parametrize("status", [403, 429, 503])
def test_azure_stt_outage_falls_back_to_local(tmp_path, monkeypatch, status):
    client, seen = client_for(tmp_path, monkeypatch, lambda r: httpx.Response(status, text=AZ_KEY), key="", **AZURE)
    with client:
        wait_ready(client)
        response = post(client, metadata(hint="en-IN"))
    assert response.status_code == 200 and response.json()["source"] == "local"
    assert len(seen) == 1 and AZ_KEY not in response.text


def test_azure_stt_without_hint_uses_local_without_a_call(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, key="", **AZURE)
    with client:
        wait_ready(client)
        response = post(client, metadata())
    assert response.json()["source"] == "local"
    assert seen == []


def test_azure_never_called_without_consent_or_flag(tmp_path, monkeypatch):
    client, seen = client_for(tmp_path, monkeypatch, key="", **AZURE)
    assert post(client, metadata(consent=False)).status_code == 403
    off, seen_off = client_for(tmp_path, monkeypatch, allow=False, key="", **AZURE)
    off.post("/v1/speak", json=SPEAK, headers=CONSENT)
    assert seen == [] and seen_off == []


def caps(client):
    return client.get("/v1/capabilities").json()


def test_capabilities_cloud_is_null_when_external_is_off(tmp_path, monkeypatch):
    for kwargs in ({"allow": False}, {"allow": False, "user_keys": True, **AZURE}):
        client, seen = client_for(tmp_path, monkeypatch, **kwargs)
        assert caps(client)["cloud"] == {"provider": None, "userKeysAllowed": False}
        assert seen == []


NONE = {"provider": None, "userKeysAllowed": False}


@pytest.mark.parametrize(("kwargs", "expected"), [
    ({}, {"provider": "sarvam", "userKeysAllowed": False}),
    ({"key": ""}, NONE),
    ({"key": "", "user_keys": True}, {"provider": "sarvam", "userKeysAllowed": True}),
    (AZURE | {"key": ""}, {"provider": "azure", "userKeysAllowed": False}),
    (AZURE | {"user_keys": True}, {"provider": "azure", "userKeysAllowed": False}),
    ({"cloud_speech_provider": "azure", "key": "k"}, NONE),
    ({"cloud_speech_provider": "azure", "azure_speech_key": AZ_KEY, "azure_speech_region": "bad.host"}, NONE),
    ({"cloud_speech_provider": "other"}, NONE),
])
def test_capabilities_cloud_reports_the_active_provider(tmp_path, monkeypatch, kwargs, expected):
    client, _ = client_for(tmp_path, monkeypatch, **kwargs)
    assert caps(client)["cloud"] == expected


def test_settings_repr_hides_azure_key_and_region():
    text = repr(Settings("local", "local", "rules", True, "/x", **AZURE))
    assert AZ_KEY not in text and "centralindia" not in text


@pytest.mark.parametrize(("kwargs", "supplied", "expected"), [
    ({"allow": False}, "", None),
    ({"key": ""}, "", None),
    ({}, "", "sarvam"),
    ({"key": "", "user_keys": True}, USER_KEY, "sarvam"),
    ({"key": "", "user_keys": False}, USER_KEY, None),
    (AZURE, USER_KEY, "azure"),
    ({"cloud_speech_provider": "azure"}, "", None),
])
def test_build_cloud_combinations(kwargs, supplied, expected):
    s = Settings("local", "local", "rules", kwargs.get("allow", True), "/x", sarvam_api_key=kwargs.get("key", SECRET),
                 allow_user_provider_keys=kwargs.get("user_keys", False),
                 **{k: v for k, v in kwargs.items() if k.startswith(("cloud_", "azure_"))})
    built = cloud_mod.build_cloud(s, supplied)
    assert (built.name if built else None) == expected
