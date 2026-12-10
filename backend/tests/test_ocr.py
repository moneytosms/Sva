"""External OCR (#167). Azure is always mocked; response shapes are from Microsoft's docs (2024-11-30), not observed."""

import asyncio
import json
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient

import app.main as main
import app.ocr as ocr
from app.config import Settings
from app.providers.azure_docintel import AzureDocIntel
from sva_contracts import OcrExtractResponse, OcrStatus

ENDPOINT = "https://sva-test.cognitiveservices.azure.com"
KEY = "azure-key-not-real-0123456789"
SENTINEL = "Zorbitol 731 milligram Quillmere"
IMG = b"\x89PNG\r\n\x1a\nSVAIMAGESENTINEL" + bytes(200)
OP = f"{ENDPOINT}/documentintelligence/documentModels/prebuilt-read/analyzeResults/abc?api-version=2024-11-30"


def line(text, x0, y0, x1, y1):
    return {"content": text, "polygon": [x0, y0, x1, y0, x1, y1, x0, y1]}


def result(pages):
    return {"status": "succeeded", "analyzeResult": {"pages": pages}}


def page(lines, width=1000, height=2000, unit="pixel"):
    return {"pageNumber": 1, "width": width, "height": height, "unit": unit, "lines": lines}


class Azure:
    """Mock Azure: records every request and answers the analyze flow."""

    def __init__(self, body=None, running=0, post_status=202, op=OP, poll_status=200):
        self.body = body if body is not None else result([page([line(SENTINEL, 100, 200, 600, 300)])])
        self.running, self.post_status, self.op, self.poll_status = running, post_status, op, poll_status
        self.seen: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.seen.append(request)
        if request.method == "POST":
            headers = {"Operation-Location": self.op} if self.post_status == 202 else {}
            return httpx.Response(self.post_status, headers=headers, json={"error": {"message": f"azure said {SENTINEL}"}})
        if self.poll_status != 200:
            return httpx.Response(self.poll_status, text=f"azure text {SENTINEL}")
        polls = sum(1 for r in self.seen if r.method == "GET")
        if polls <= self.running:
            return httpx.Response(200, json={"status": "running"})
        return httpx.Response(200, json=self.body)


def meta(consent=True):
    return json.dumps({"sessionId": str(uuid.uuid4()), "externalProcessingConsent": consent})


def build(tmp_path, monkeypatch, azure, *, allow=True, endpoint=ENDPOINT, key=KEY):
    transport = httpx.MockTransport(azure)
    monkeypatch.setattr(ocr, "AzureDocIntel", lambda e, k: AzureDocIntel(e, k, transport=transport, poll_seconds=0))
    s = Settings("local", "local", "rules", allow, str(tmp_path), azure_docintel_endpoint=endpoint, azure_docintel_key=key)
    return TestClient(main.create_app(s))


def post(client, *, metadata=None, data=IMG, mime="image/png", consent=True):
    md = meta(consent) if metadata is None else metadata
    return client.post("/v1/ocr/extract", data={"metadata": md}, files={"image": ("scan", data, mime)})


def no_leak(r: httpx.Response):
    for secret in (KEY, ENDPOINT, "sva-test", "azure said", "azure text", SENTINEL):
        assert secret not in r.text
    assert r.headers["cache-control"] == "no-store"


def test_no_consent_is_403_and_azure_is_never_called(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure)
    for md in (meta(False), json.dumps({"sessionId": str(uuid.uuid4()), "externalProcessingConsent": "true"}),
               json.dumps({"sessionId": str(uuid.uuid4())}), json.dumps([])):
        r = post(client, metadata=md)
        assert r.status_code == 403 and r.json()["error"]["code"] == "CONSENT_REQUIRED"
        no_leak(r)
    assert azure.seen == []


def test_consent_is_checked_before_the_provider_flag_and_media_type(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure, allow=False)
    r = post(client, consent=False, mime="text/plain")
    assert r.status_code == 403
    assert azure.seen == []


def test_default_environment_is_disabled_and_post_is_503(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure, allow=False, endpoint="", key="")
    st = OcrStatus.model_validate(client.get("/v1/ocr/status").json())
    assert (st.external.provider, st.external.state) == ("none", "disabled")
    r = post(client)
    assert r.status_code == 503 and r.json()["error"]["code"] == "PROVIDER_UNAVAILABLE"
    assert azure.seen == []
    assert client.get("/health").status_code in (200, 503)


@pytest.mark.parametrize("kw", [
    {"allow": False}, {"key": ""}, {"endpoint": ""}, {"endpoint": "http://sva-test.cognitiveservices.azure.com"},
    {"endpoint": "https://user:pw@sva-test.cognitiveservices.azure.com"},
])
def test_each_missing_setting_keeps_it_off(tmp_path, monkeypatch, kw):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure, **kw)
    assert client.get("/v1/ocr/status").json()["external"] == {"provider": "none", "state": "disabled"}
    r = post(client)
    assert r.status_code == 503
    no_leak(r)
    assert azure.seen == []


def test_status_is_ready_only_when_all_set_and_makes_no_call(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure)
    r = client.get("/v1/ocr/status")
    st = OcrStatus.model_validate(r.json())
    assert (st.external.provider, st.external.state, st.maxPages) == ("azure-document-intelligence", "ready", 1)
    assert r.headers["cache-control"] == "no-store"
    assert azure.seen == []


def test_settings_repr_hides_endpoint_and_key():
    s = Settings("local", "local", "rules", True, "/x", azure_docintel_endpoint=ENDPOINT, azure_docintel_key=KEY)
    assert KEY not in repr(s) and ENDPOINT not in repr(s)


def test_success_maps_pixel_boxes_and_keeps_text_exactly(tmp_path, monkeypatch):
    texts = ["  Tab Zorbitol 5 MG  ", "മരുന്ന് 0 १२", SENTINEL]
    body = result([page([line(texts[0], 100, 200, 600, 300), line(texts[1], -50, 1900, 1100, 2100), line(texts[2], 0, 0, 1000, 2000)])])
    azure = Azure(body)
    client = build(tmp_path, monkeypatch, azure)
    r = post(client)
    assert r.status_code == 200 and r.headers["cache-control"] == "no-store"
    out = OcrExtractResponse.model_validate(r.json())
    assert out.engine == "azure-document-intelligence" and out.processingPlace == "external"
    assert (out.pageCount, out.pagesRead, out.warnings) == (1, 1, [])
    assert [ln.text for ln in out.lines] == texts
    a, b, c = (ln.box for ln in out.lines)
    assert (a.x, a.y, a.w, a.h) == pytest.approx((0.1, 0.1, 0.5, 0.05))
    assert (b.x, b.y, b.w, b.h) == pytest.approx((0.0, 0.95, 1.0, 0.05))
    assert (c.x, c.y, c.w, c.h) == (0.0, 0.0, 1.0, 1.0)
    post_req = azure.seen[0]
    assert post_req.method == "POST" and post_req.content == IMG
    assert post_req.headers["content-type"] == "image/png"
    assert post_req.headers["ocp-apim-subscription-key"] == KEY
    assert str(post_req.url) == f"{ENDPOINT}/documentintelligence/documentModels/prebuilt-read:analyze?api-version=2024-11-30"


def test_inch_unit_page_is_divided_by_its_own_size(tmp_path, monkeypatch):
    body = result([page([line("Rx", 1.0, 2.0, 4.25, 3.0)], width=8.5, height=11, unit="inch")])
    client = build(tmp_path, monkeypatch, Azure(body))
    r = post(client, mime="application/pdf", data=b"%PDF-1.4 test")
    box = r.json()["lines"][0]["box"]
    assert (box["x"], box["y"], box["w"], box["h"]) == pytest.approx((1 / 8.5, 2 / 11, 3.25 / 8.5, 1 / 11))


def test_polls_through_running_to_succeeded_with_the_key_each_time(tmp_path, monkeypatch):
    azure = Azure(running=2)
    client = build(tmp_path, monkeypatch, azure)
    assert post(client).status_code == 200
    gets = [r for r in azure.seen if r.method == "GET"]
    assert len(gets) == 3
    assert all(str(r.url) == OP and r.headers["ocp-apim-subscription-key"] == KEY for r in gets)


def test_pdf_with_three_pages_reads_the_first_and_warns(tmp_path, monkeypatch):
    pages = [page([line("one", 0, 0, 10, 10)]), page([line("two", 0, 0, 10, 10)]), page([])]
    client = build(tmp_path, monkeypatch, Azure(result(pages)))
    out = post(client, mime="application/pdf", data=b"%PDF-1.4").json()
    assert (out["pageCount"], out["pagesRead"], out["warnings"]) == (3, 1, ["PAGES_TRUNCATED"])
    assert [ln["text"] for ln in out["lines"]] == ["one"]


def test_lines_are_capped_and_empty_or_overlong_lines_are_skipped(tmp_path, monkeypatch):
    many = [line(f"l{i}", 0, 0, 10, 10) for i in range(600)]
    many[1] = line("", 0, 0, 10, 10)
    many[2] = line("   ", 0, 0, 10, 10)
    many[3] = line("x" * 1001, 0, 0, 10, 10)
    many[4] = line("y" * 1000, 0, 0, 10, 10)
    client = build(tmp_path, monkeypatch, Azure(result([page(many)])))
    out = post(client).json()
    assert len(out["lines"]) == 500 and out["warnings"] == ["LINES_TRUNCATED"]
    assert "x" * 1001 not in [ln["text"] for ln in out["lines"]] and "y" * 1000 in [ln["text"] for ln in out["lines"]]


def test_foreign_operation_location_is_refused_and_never_called(tmp_path, monkeypatch):
    for op in ("https://evil.example.com/x", f"{ENDPOINT}.evil.example.com/x", "http://sva-test.cognitiveservices.azure.com/x",
               f"https://user@{ENDPOINT[8:]}/x", "", "/relative"):
        azure = Azure(op=op)
        client = build(tmp_path, monkeypatch, azure)
        r = post(client)
        assert r.status_code == 503 and r.json()["error"]["code"] == "PROVIDER_UNAVAILABLE"
        no_leak(r)
        assert [x.method for x in azure.seen] == ["POST"], op


def test_redirect_is_not_followed(tmp_path, monkeypatch):
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(302, headers={"Location": "https://evil.example.com/steal"})

    client = build(tmp_path, monkeypatch, handler)
    r = post(client)
    assert r.status_code == 503
    assert [x.url.host for x in seen] == ["sva-test.cognitiveservices.azure.com"]


@pytest.mark.parametrize("status,code,http,retry", [
    (401, "PROVIDER_UNAVAILABLE", 503, False), (403, "PROVIDER_UNAVAILABLE", 503, False),
    (404, "PROVIDER_UNAVAILABLE", 503, True), (429, "PROVIDER_UNAVAILABLE", 503, False),
    (500, "PROVIDER_UNAVAILABLE", 503, True), (503, "PROVIDER_UNAVAILABLE", 503, True),
    (400, "INVALID_INPUT", 422, False), (413, "INVALID_INPUT", 422, False),
])
def test_azure_errors_become_sanitized_errors(tmp_path, monkeypatch, status, code, http, retry):
    client = build(tmp_path, monkeypatch, Azure(post_status=status))
    r = post(client)
    e = r.json()["error"]
    assert (r.status_code, e["code"], e["retryable"]) == (http, code, retry)
    no_leak(r)
    if status == 429:
        assert e["message"] == "The free monthly reading limit may be used up."


def test_poll_errors_failed_analysis_and_malformed_results_are_sanitized(tmp_path, monkeypatch):
    bad = [
        Azure(poll_status=500), Azure(poll_status=429),
        Azure({"status": "failed", "error": {"message": SENTINEL}}),
        Azure({"status": "weird"}), Azure(result([])), Azure({"status": "succeeded"}),
        Azure(result([page([line("x", 0, 0, 1, 1)], width=0)])),
        Azure(result([page([{"content": "x", "polygon": [1, 2, 3]}])])),
        Azure(result([page([{"content": "x", "polygon": ["a", "b", "c", "d"]}])])),
    ]
    for azure in bad:
        client = build(tmp_path, monkeypatch, azure)
        r = post(client)
        assert r.status_code == 503 and r.json()["error"]["code"] == "PROVIDER_UNAVAILABLE"
        no_leak(r)


def test_transport_errors_and_non_json_are_sanitized(tmp_path, monkeypatch):
    def boom(request):
        raise httpx.ConnectError(f"connect to {ENDPOINT} with {KEY} {SENTINEL}")

    r = post(build(tmp_path, monkeypatch, boom))
    assert r.status_code == 503
    no_leak(r)

    def html(request):
        return httpx.Response(202, headers={"Operation-Location": OP}) if request.method == "POST" else httpx.Response(200, text="<html>")

    r = post(build(tmp_path, monkeypatch, html))
    assert r.status_code == 503
    no_leak(r)


def test_poll_timeout_is_provider_timeout(tmp_path, monkeypatch):
    monkeypatch.setattr(ocr, "REQUEST_TIMEOUT_SECONDS", 0.3)
    client = build(tmp_path, monkeypatch, Azure(running=10**9))
    r = post(client)
    assert r.status_code == 504 and r.json()["error"]["code"] == "PROVIDER_TIMEOUT"
    no_leak(r)


def test_oversized_body_is_413_and_azure_is_not_called(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure)
    r = post(client, data=bytes(ocr.MAX_IMAGE_BYTES + 1))
    assert r.status_code == 413 and r.json()["error"]["code"] == "INVALID_INPUT"
    assert azure.seen == []
    r = post(client, data=bytes(ocr.MAX_MULTIPART_BYTES + 10))
    assert r.status_code == 413
    assert azure.seen == []


def test_wrong_media_type_and_non_multipart_are_415(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure)
    for mime in ("text/plain", "image/gif", "audio/wav"):
        r = post(client, mime=mime)
        assert r.status_code == 415 and r.json()["error"]["code"] == "UNSUPPORTED_MEDIA"
    r = client.post("/v1/ocr/extract", json={"externalProcessingConsent": True})
    assert r.status_code == 415
    assert azure.seen == []


def test_missing_parts_and_bad_metadata_are_400(tmp_path, monkeypatch):
    azure = Azure()
    client = build(tmp_path, monkeypatch, azure)
    assert client.post("/v1/ocr/extract", data={"metadata": meta()}, files={"other": ("a", IMG, "image/png")}).status_code == 400
    assert post(client, metadata="not json").status_code == 400
    assert post(client, metadata=json.dumps({"sessionId": "nope", "externalProcessingConsent": True})).status_code == 400
    assert post(client, metadata=json.dumps({"sessionId": str(uuid.uuid4()), "externalProcessingConsent": True, "x": 1})).status_code == 400
    assert post(client, data=b"").status_code == 400
    assert azure.seen == []


def test_second_concurrent_request_gets_busy(tmp_path, monkeypatch):
    started, gate = asyncio.Event(), asyncio.Event()
    inner = Azure()

    async def handler(request):
        started.set()
        await gate.wait()
        return inner(request)

    transport = httpx.MockTransport(handler)
    monkeypatch.setattr(ocr, "AzureDocIntel", lambda e, k: AzureDocIntel(e, k, transport=transport, poll_seconds=0))
    s = Settings("local", "local", "rules", True, str(tmp_path), azure_docintel_endpoint=ENDPOINT, azure_docintel_key=KEY)
    app = main.create_app(s)

    async def go():
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://t") as c:
            def req():
                return c.post("/v1/ocr/extract", data={"metadata": meta()}, files={"image": ("s", IMG, "image/png")})

            first = asyncio.create_task(req())
            await asyncio.wait_for(started.wait(), 5)
            second = await req()
            gate.set()
            return second, await first

    second, first = asyncio.run(go())
    assert second.status_code == 429 and second.json()["error"]["code"] == "BUSY"
    assert first.status_code == 200
    no_leak(second)
