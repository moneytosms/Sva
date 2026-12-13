"""Ephemeral synthetic requests only. No HTTP log, file sink or external redirects."""
import json
import socket
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer


class Provider(ThreadingHTTPServer):
    def __init__(self):
        super().__init__(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server_port}/v1"
        self.mode = "ok"
        self.requests = []
        self.disconnected = threading.Event()
        self.received = threading.Event()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.server.requests.append((self.path, dict(self.headers), {}))
        self.send_error(405)

    def do_POST(self):
        server = self.server
        mode = server.mode
        body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        server.requests.append((self.path, dict(self.headers), body))
        server.received.set()
        if mode == "delay":
            self.connection.settimeout(1)
            try:
                if not self.connection.recv(1, socket.MSG_PEEK):
                    server.disconnected.set()
                    return
            except ConnectionResetError:
                server.disconnected.set()
                return
            except TimeoutError:
                pass
        if mode == "redirect" and self.path != "/redirected":
            self.send_response(302)
            self.send_header("Location", "/redirected")
            self.end_headers()
            return
        if mode == "limited":
            self.send_response(429)
            self.send_header("Retry-After", "1")
            self.end_headers()
            return
        content = "{" if mode == "invalid" else '{"intent":"QUERY_TODAY"}'
        payload = json.dumps({
            "id": "chatcmpl-fixture", "model": body["model"], "object": "chat.completion",
            "created": int(time.time()), "choices": [{"index": 0, "finish_reason": "stop",
                "message": {"role": "assistant", "content": content}}],
        }).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        try:
            self.wfile.write(payload)
        except OSError:
            pass
