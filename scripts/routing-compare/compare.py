"""Run as a standalone process: deny network except the active fake provider."""
import asyncio
import contextlib
import json
import os
import statistics
import sys
import threading
import time
from pathlib import Path

import httpx

from fake_provider import Provider

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "backend"), str(ROOT / "contracts/python")]
from app.routed.adapters.compatible import CompatibleChat
from app.routed.types import RouteSecret, RoutedFailure

MARKER = "sva-routing-fixture"
SCHEMA = {"type": "object", "additionalProperties": False, "required": ["intent"],
          "properties": {"intent": {"type": "string", "enum": ["QUERY_TODAY"]}}}
MODEL = "gpt-4o-mini"
ROUTE = RouteSecret(routeId="fixture", version=1, kind="openai_compatible",
                    baseUrl="https://fixture.invalid/v1", model=MODEL, upstream=None, key="fixture")
allowed = None
blocked = 0


def restrict(event, args):
    global blocked
    if event == "socket.connect" and args[1] != allowed or (
        event == "socket.getaddrinfo" and args[0] != "127.0.0.1"
    ):
        blocked += 1
        raise PermissionError("fixture only")


class Loopback(httpx.AsyncHTTPTransport):
    async def handle_async_request(self, request):
        assert request.url.host == "fixture.invalid"
        request.url = request.url.copy_with(scheme="http", host=allowed[0], port=allowed[1])
        request.headers["host"] = request.url.netloc.decode()
        return await super().handle_async_request(request)


class Sink:
    seen = False

    def write(self, text):
        self.seen |= MARKER in text
        return len(text)

    def flush(self):
        pass


async def invoke(provider, sdk, strict, prompt, timeout):
    if sdk is None:
        return await CompatibleChat(Loopback(trust_env=False)).complete_json(
            ROUTE, MARKER, prompt, SCHEMA, timeout)
    result = await sdk.acompletion(
        model="openai/" + MODEL, api_base=provider.url, api_key="fixture",
        messages=[{"role": "system", "content": MARKER}, {"role": "user", "content": prompt}],
        response_format={"type": "json_schema", "json_schema": {
            "name": "sva", "strict": True, "schema": SCHEMA}},
        temperature=0, stream=False, timeout=timeout, **({"num_retries": 0} if strict else {}))
    return json.loads(result.choices[0].message.content)


async def probe(sdk, strict, prompts):
    global allowed
    with Provider() as server:
        allowed = server.server_address
        thread = threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True)
        thread.start()

        async def run(mode, prompt):
            server.mode = "delay" if mode in ("cancel", "timeout") else mode
            server.received.clear()
            start = time.monotonic()
            count = len(server.requests)
            task = asyncio.create_task(invoke(server, sdk, strict, prompt, .2 if mode == "timeout" else 4))
            try:
                if mode == "cancel" and await asyncio.to_thread(server.received.wait, 2):
                    task.cancel()
                value = await asyncio.wait_for(task, 6)
                status = "pass" if value == {"intent": "QUERY_TODAY"} else "invalid"
            except asyncio.CancelledError:
                status = "cancelled"
            except RoutedFailure as exc:
                status = exc.code
            except Exception as exc:
                status = type(exc).__name__
            return status, len(server.requests) - count, round((time.monotonic() - start) * 1000, 1)

        try:
            rows = [await run("ok", prompt) for prompt in prompts]
            out = {"passed": sum(row[0] == "pass" for row in rows),
                   "median_ms": statistics.median(row[2] for row in rows),
                   "first": rows[0], "requests": len(server.requests)}
            for mode in ("ok", "invalid", "redirect", "limited", "cancel", "timeout"):
                out[mode] = await run(mode, prompts[0])
                if mode == "cancel":
                    out["closed"] = await asyncio.to_thread(server.disconnected.wait, .6)
            out["headers"] = sorted({h.lower() for _, headers, _ in server.requests for h in headers})
            bodies = [body for _, _, body in server.requests if body]
            out["same_route_schema"] = bool(bodies) and all(
                path == "/v1/chat/completions" and body.get("model") == MODEL and
                body.get("response_format", {}).get("json_schema", {}).get("schema") == SCHEMA
                for path, _, body in server.requests if body)
            if any({"tools", "functions", "tool_choice"} & body.keys() for body in bodies):
                raise RuntimeError("unexpected tool fields")
            return out
        finally:
            server.shutdown()
            thread.join()
            allowed = None


async def main():
    os.environ.clear()
    os.environ.update(LITELLM_LOCAL_MODEL_COST_MAP="True", LITELLM_TELEMETRY="False",
                      NO_PROXY="*", TOKENIZERS_PARALLELISM="false")
    sys.addaudithook(restrict)
    prompts = [f"Show today's plan. Synthetic case {i:02}" for i in range(20)]
    sdk = None
    for name in ("direct", "sdk", "restricted"):
        sink = Sink()
        before = blocked
        with contextlib.redirect_stdout(sink), contextlib.redirect_stderr(sink):
            if name == "sdk":
                try:
                    import litellm as sdk
                except ImportError:
                    sys.__stdout__.write("SDK unavailable; both SDK profiles untested.\n")
                    return 2
                sdk.telemetry = False
            if name == "restricted":
                sdk.drop_params = True
                sdk.turn_off_message_logging = True
            result = await probe(sdk, name == "restricted", prompts)
        print(name, json.dumps(dict(result, prompt_on_console=sink.seen, blocked=blocked-before)), flush=True)
        if name == "direct" and result["passed"] != 20:
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
