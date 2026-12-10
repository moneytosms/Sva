import asyncio
import io
import wave
from time import monotonic

import httpx
import pytest

from app.config import Settings
from app.providers.azure_speech import AzureSTT, AzureTTS
from app.providers.whisper import SpeechFailure

KEY = "az-test-not-a-real-key"
REGION = "centralindia"


def wav(seconds: float) -> bytes:
    output = io.BytesIO()
    with wave.open(output, "wb") as audio:
        audio.setparams((1, 2, 16_000, 0, "NONE", "not compressed"))
        audio.writeframes(b"\x00\x01" * int(16_000 * seconds))
    return output.getvalue()


def riff(n: int = 100) -> bytes:
    pcm = b"\x00\x00" * n
    return b"RIFF" + (36 + len(pcm)).to_bytes(4, "little") + b"WAVEfmt " + bytes(20) + b"data" + len(pcm).to_bytes(4, "little") + pcm


def stt(handler):
    seen = []

    def recording(request):
        seen.append(request)
        return handler(request)

    return AzureSTT(KEY, REGION, transport=httpx.MockTransport(recording)), seen


def tts(handler):
    seen = []

    def recording(request):
        seen.append(request)
        return handler(request)

    return AzureTTS(KEY, REGION, transport=httpx.MockTransport(recording)), seen


def run_stt(provider, audio=None, hint="ml-IN", max_seconds=120):
    return asyncio.run(provider.transcribe(audio or wav(1), "audio/wav", max_seconds, hint, monotonic() + 30))


def ok(text="മരുന്ന് കഴിച്ചോ"):
    return httpx.Response(200, json={"RecognitionStatus": "Success", "DisplayText": text, "Offset": 0, "Duration": 1})


def test_stt_success_maps_to_one_segment():
    def handler(request):
        assert request.headers["ocp-apim-subscription-key"] == KEY
        assert request.url.host == f"{REGION}.stt.speech.microsoft.com"
        assert request.url.params["language"] == "ml-IN"
        assert request.headers["content-type"] == "audio/wav; codecs=audio/pcm; samplerate=16000"
        return ok()

    provider, seen = stt(handler)
    body = run_stt(provider)
    assert body.source == "cloud"
    assert [s.text for s in body.segments] == ["മരുന്ന് കഴിച്ചോ"]
    assert (body.segments[0].startMs, body.segments[0].endMs) == (0, 1000)
    assert body.segments[0].speaker == "unknown"
    assert len(seen) == 1


@pytest.mark.parametrize("status", ["NoMatch", "InitialSilenceTimeout", "BabbleTimeout"])
def test_stt_no_match_is_no_speech(status):
    provider, _ = stt(lambda r: httpx.Response(200, json={"RecognitionStatus": status}))
    with pytest.raises(SpeechFailure) as info:
        run_stt(provider)
    assert info.value.code == "NO_SPEECH"


def test_stt_without_a_locale_hint_does_not_call_azure():
    provider, seen = stt(lambda r: ok())
    with pytest.raises(SpeechFailure) as info:
        run_stt(provider, hint=None)
    assert info.value.code == "PROVIDER_UNAVAILABLE"
    assert seen == []


@pytest.mark.parametrize("status", [401, 403, 429, 500, 502, 503])
def test_stt_http_failures_are_unavailable_without_vendor_text(status):
    provider, _ = stt(lambda r: httpx.Response(status, text=f"quota exceeded for {KEY} in {REGION}"))
    with pytest.raises(SpeechFailure) as info:
        run_stt(provider)
    assert info.value.code == "PROVIDER_UNAVAILABLE"
    assert info.value.retryable is (status in (429, 500, 502, 503))
    assert KEY not in str(info.value) and REGION not in str(info.value)


@pytest.mark.parametrize("reply", [
    httpx.Response(200, text="not json"),
    httpx.Response(200, json=[]),
    httpx.Response(200, json={"RecognitionStatus": "Success"}),
    httpx.Response(200, json={"RecognitionStatus": "Success", "DisplayText": 5}),
    httpx.Response(200, json={"RecognitionStatus": "Error"}),
    httpx.Response(200, json={"RecognitionStatus": "Surprise"}),
])
def test_stt_malformed_replies_are_unavailable(reply):
    provider, _ = stt(lambda r: reply)
    with pytest.raises(SpeechFailure) as info:
        run_stt(provider)
    assert info.value.code == "PROVIDER_UNAVAILABLE"


def test_stt_transport_error_does_not_echo_details():
    def boom(request):
        raise httpx.ConnectError(f"cannot reach {request.url} with {KEY}")

    provider, _ = stt(boom)
    with pytest.raises(SpeechFailure) as info:
        run_stt(provider)
    assert info.value.code == "PROVIDER_UNAVAILABLE"
    assert KEY not in str(info.value) and REGION not in str(info.value)


def test_stt_splits_audio_over_55_seconds():
    provider, seen = stt(lambda r: ok("ok"))
    body = run_stt(provider, wav(70))
    assert len(seen) == 2
    assert [(s.startMs, s.endMs) for s in body.segments] == [(0, 55_000), (55_000, 70_000)]


def test_stt_deadline_is_enforced():
    provider, seen = stt(lambda r: ok())
    with pytest.raises(SpeechFailure) as info:
        asyncio.run(provider.transcribe(wav(1), "audio/wav", 30, "en-IN", monotonic() - 1))
    assert info.value.code == "PROVIDER_TIMEOUT"
    assert seen == []


def test_stt_rejects_a_region_that_is_not_a_plain_label():
    with pytest.raises(ValueError):
        AzureSTT(KEY, "evil.example.com/x")


@pytest.mark.parametrize(("locale", "voice"), [("en-IN", "en-IN-NeerjaNeural"), ("ml-IN", "ml-IN-SobhanaNeural"), ("hi-IN", "hi-IN-SwaraNeural")])
def test_tts_builds_fixed_ssml_with_locale_voice(locale, voice):
    def handler(request):
        assert request.headers["ocp-apim-subscription-key"] == KEY
        assert request.headers["content-type"] == "application/ssml+xml"
        assert request.headers["x-microsoft-outputformat"] == "riff-24khz-16bit-mono-pcm"
        assert request.url == f"https://{REGION}.tts.speech.microsoft.com/cognitiveservices/v1"
        assert request.content.decode() == f"<speak version='1.0' xml:lang='{locale}'><voice xml:lang='{locale}' name='{voice}'>Take it.</voice></speak>"
        return httpx.Response(200, content=riff())

    provider, seen = tts(handler)
    assert asyncio.run(provider.synthesize("Take it.", locale))[:4] == b"RIFF"
    assert len(seen) == 1


def test_tts_escapes_markup_characters():
    provider, seen = tts(lambda r: httpx.Response(200, content=riff()))
    asyncio.run(provider.synthesize("a & b < c > d \" e ' f", "en-IN"))
    sent = seen[0].content.decode()
    assert ">a &amp; b &lt; c &gt; d &quot; e &apos; f</voice>" in sent


def test_tts_injected_voice_tag_stays_data():
    attack = '</voice><voice name="x">pwned'
    provider, seen = tts(lambda r: httpx.Response(200, content=riff()))
    asyncio.run(provider.synthesize(attack, "en-IN"))
    sent = seen[0].content.decode()
    assert sent.count("<voice") == 1 and sent.count("</voice>") == 1
    assert "&lt;/voice&gt;&lt;voice name=&quot;x&quot;&gt;pwned" in sent


def test_tts_drops_control_characters():
    provider, seen = tts(lambda r: httpx.Response(200, content=riff()))
    asyncio.run(provider.synthesize("hi\x00\x1b there", "en-IN"))
    assert ">hi there<" in seen[0].content.decode()


def test_tts_empty_text_is_invalid_input_without_a_call():
    provider, seen = tts(lambda r: httpx.Response(200, content=riff()))
    with pytest.raises(SpeechFailure) as info:
        asyncio.run(provider.synthesize("\x00 \x1b", "en-IN"))
    assert info.value.code == "INVALID_INPUT"
    assert seen == []


@pytest.mark.parametrize("status", [400, 401, 403, 429, 500, 502, 503])
def test_tts_http_failures_are_unavailable_without_vendor_text(status):
    provider, _ = tts(lambda r: httpx.Response(status, text=f"denied {KEY} {REGION}"))
    with pytest.raises(SpeechFailure) as info:
        asyncio.run(provider.synthesize("Hello.", "en-IN"))
    assert info.value.code == "PROVIDER_UNAVAILABLE"
    assert KEY not in str(info.value) and REGION not in str(info.value)


@pytest.mark.parametrize("content", [b"", b"not audio at all", b"RIFF" + bytes(4) + b"AVI ", riff(6 * 1024 * 1024)])
def test_tts_rejects_non_wav_or_oversized_audio(content):
    provider, _ = tts(lambda r: httpx.Response(200, content=content))
    with pytest.raises(SpeechFailure) as info:
        asyncio.run(provider.synthesize("Hello.", "en-IN"))
    assert info.value.code == "PROVIDER_UNAVAILABLE"


def test_tts_transport_error_does_not_echo_details():
    def boom(request):
        raise httpx.ReadTimeout(f"{request.url} {KEY}")

    provider, _ = tts(boom)
    with pytest.raises(SpeechFailure) as info:
        asyncio.run(provider.synthesize("Hello.", "en-IN"))
    assert KEY not in str(info.value) and REGION not in str(info.value)


def test_key_and_region_never_appear_in_repr():
    for obj in (AzureSTT(KEY, REGION), AzureTTS(KEY, REGION), Settings("local", "local", "rules", True, "/x", azure_speech_key=KEY, azure_speech_region=REGION)):
        assert KEY not in repr(obj) and REGION not in repr(obj)
