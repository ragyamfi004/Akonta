"""The app's own syncing code on two phones, against the real tables and rules."""
import json, shutil, subprocess, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import pytest
from conftest import Person

ASK = {"create_shop": ("select public.create_shop(%s)", ["name"]), "push": ("select public.push(%s, %s::jsonb, %s)", ["shop", "changes", "copy"]),
       "claim_copy": ("select public.claim_copy(%s, %s, %s, %s, %s)", ["shop", "since", "restore", "upto", "phone"])}
TABLES = ["members", "customers", "items", "sales", "payments", "settings", "history", "stock_moves"]


def keep_copy(server, shop):
    """What the nightly backup does, for one shop."""
    return {t: server.execute(f"select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.{t} r where {'id' if t == 'shops' else 'shop_id'} = %s", [shop]).fetchone()[0] for t in ["shops", *TABLES]}


def put_back(server, shop, copy):
    """An older copy replaces the shop, line by line and with no triggers, like a real restore. Then the one step that tells the phones."""
    with server.transaction():
        server.execute("set local session_replication_role = replica")
        for t in ["shops", *TABLES]:
            server.execute(f"delete from public.{t} where {'id' if t == 'shops' else 'shop_id'} = %s", [shop])
            made = {r[0] for r in server.execute("select column_name from information_schema.columns where table_schema = 'public' and table_name = %s and is_generated = 'NEVER'", [t])}
            names = ", ".join(sorted(made))
            server.execute(f"insert into public.{t} ({names}) select {names} from jsonb_populate_recordset(null::public.{t}, %s::jsonb)", [json.dumps(copy[t])])
    server.execute("insert into private.copies (shop_id, restore_id, healed_to) select id, gen_random_uuid(), last_seq from public.shops where id = %s on conflict (shop_id) do update set copy = gen_random_uuid(), restore_id = excluded.restore_id, healed_to = excluded.healed_to, healed_by = null", [shop])


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed")
def test_two_phones(server):
    copies = {}

    class Door(BaseHTTPRequestHandler):
        def do_POST(self):
            what, given = self.path[1:], json.loads(self.rfile.read(int(self.headers["content-length"])))
            me, status = Person(server, self.headers["x-user"]), 200
            try:
                server.execute("insert into auth.users values (%s, 'x@example.com') on conflict do nothing", [me.user])
                if what == "pull":
                    out = me.pull(given["shop"], given["since"], given["most"], given.get("copy"))
                elif what == "keep_copy":
                    copies[given["shop"]] = out = keep_copy(server, given["shop"])
                elif what == "put_back":
                    out = put_back(server, given["shop"], copies[given["shop"]])
                else:
                    sql, names = ASK[what]
                    out = me.ask(sql, *[json.dumps(given[n]) if n == "changes" else given.get(n) for n in names])[0][0]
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
