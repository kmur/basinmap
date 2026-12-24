import json
import sys
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import check_data_address as cda  # noqa: E402


class CheckDataAddress(unittest.TestCase):
    def serve(self, status, cors):
        class H(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(status)
                if cors:
                    self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()

            def log_message(self, *a):
                pass

        srv = HTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close)
        self.addCleanup(srv.shutdown)
        import urllib.request
        direct = urllib.request.build_opener(urllib.request.ProxyHandler({})).open
        return cda.problem(f"http://127.0.0.1:{srv.server_port}", "https://staging.basinmap.org", direct)

    def test_answers(self):
        self.assertEqual(self.serve(206, True), "")
        self.assertIn("CORS", self.serve(206, False))
        self.assertIn("byte ranges", self.serve(200, True))
        self.assertEqual(self.serve(404, True), "HTTP 404")

    def test_no_such_address(self):
        def nobody(*_a, **_k):
            raise OSError("name not known")
        self.assertIn("no answer", cda.problem("https://x.invalid", "https://basinmap.org", nobody))

    def test_address_of_each_site(self):
        text = (ROOT / "wrangler.jsonc").read_text(encoding="utf-8")
        self.assertEqual(cda.data_url("production", text), "https://data.basinmap.org")
        self.assertEqual(cda.data_url("staging", text), "https://staging-data.basinmap.org")
        self.assertEqual(cda.data_url("staging", json.dumps({"env": {"staging": {"vars": {"PUBLIC_DATA_URL": "/api/r2"}}}})), "/api/r2")


if __name__ == "__main__":
    unittest.main()
