import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SAMPLE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "sample.json")
with open(SAMPLE_PATH, "r", encoding="utf-8-sig") as handle:
    SAMPLE = json.load(handle)


class Handler(BaseHTTPRequestHandler):
    def _send(self, status, payload):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin", "*"))
        self.send_header("Access-Control-Allow-Headers", "authorization, content-type")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204, {})

    def do_GET(self):
        if self.path.startswith("/api/meta"):
            self._send(200, {
                "version": "2",
                "sample_available": True,
                "classifier_training": "ready",
                "llm_enabled": False,
                "llm_model": None,
                "labels": ["supported", "partial", "insufficient", "contradicted"],
                "auth_required": True,
                "github_oauth_enabled": True,
            })
        elif self.path.startswith("/api/auth/me"):
            self._send(401, {
                "detail": "Connect GitHub to continue.",
                "code": "auth_required",
            })
        elif self.path.startswith("/api/sample"):
            self._send(200, SAMPLE)
        else:
            self._send(404, {"detail": "not found"})

    def do_POST(self):
        if self.path.startswith("/api/analyze"):
            self._send(200, SAMPLE)
        else:
            self._send(404, {"detail": "not found"})

    def log_message(self, *args):
        pass


ThreadingHTTPServer(("127.0.0.1", 8010), Handler).serve_forever()
