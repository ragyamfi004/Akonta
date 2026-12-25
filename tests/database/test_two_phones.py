"""The app's own syncing code on two phones, against the real tables and rules."""
import json, shutil, subprocess, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import pytest
from conftest import Person

ASK = {"create_shop": ("select public.create_shop(%s)", ["name"]), "push": ("select public.push(%s, %s::jsonb)", ["shop", "changes"])}


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed")
def test_two_phones(server):
    class Door(BaseHTTPRequestHandler):
        def do_POST(self):
            what, given = self.path[1:], json.loads(self.rfile.read(int(self.headers["content-length"])))
            me, status = Person(server, self.headers["x-user"]), 200
            try:
                server.execute("insert into auth.users values (%s, 'x@example.com') on conflict do nothing", [me.user])
                if what == "pull":
                    out = me.pull(given["shop"], given["since"], given["most"])
                else:
                    sql, names = ASK[what]
                    out = me.ask(sql, *[json.dumps(given[n]) if n == "changes" else given[n] for n in names])[0][0]
            except Exception as e:
                status, out = 400, {"message": str(e), "code": getattr(e, "sqlstate", None) or ""}
            body = json.dumps(out, default=lambda x: int(x) if type(x).__name__ == "Decimal" and x == int(x) else float(x) if type(x).__name__ == "Decimal" else str(x)).encode()
            self.send_response(status); self.send_header("content-length", str(len(body))); self.end_headers(); self.wfile.write(body)

        def log_message(self, *a):
            pass

    web = HTTPServer(("127.0.0.1", 0), Door)
    threading.Thread(target=web.serve_forever, daemon=True).start()
    try:
        run = subprocess.run(["node", "tests/js/sync.test.mjs", f"http://127.0.0.1:{web.server_port}"],
                             cwd=Path(__file__).resolve().parents[2], capture_output=True, text=True, timeout=300)
        assert run.returncode == 0, run.stdout + run.stderr
    finally:
        web.shutdown()
