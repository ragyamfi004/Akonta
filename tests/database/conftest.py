"""Starts a throwaway PostgreSQL with Akontaa's real tables and rules, for the break-in tests."""
import glob, json, os, shutil, subprocess, tempfile, uuid
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parents[2]
RECORDS = ["customers", "items", "sales", "payments", "settings", "history", "stock_moves"]


@pytest.fixture(scope="session")
def server():
    psycopg = pytest.importorskip("psycopg") if not os.environ.get("CI") else __import__("psycopg")
    found = sorted(glob.glob("/usr/lib/postgresql/*/bin")) + ([os.path.dirname(shutil.which("initdb"))] if shutil.which("initdb") else [])
    if not found:
        assert not os.environ.get("CI"), "The break-in tests must run before a release, and PostgreSQL is missing"
        pytest.skip("needs PostgreSQL installed")
    folder = tempfile.mkdtemp(prefix="akonta-db-", dir="/tmp")
    as_user = []
    if os.geteuid() == 0:  # PostgreSQL refuses to run as root
        shutil.chown(folder, "postgres")
        as_user = ["runuser", "-u", "postgres", "--"]
    run = lambda tool, *a: subprocess.run([*as_user, f"{found[-1]}/{tool}", *a], check=True, stdout=subprocess.DEVNULL, cwd="/tmp")
    try:
        run("initdb", "-D", f"{folder}/data", "-U", "postgres", "-A", "trust")
        run("pg_ctl", "-D", f"{folder}/data", "-l", f"{folder}/log", "-w", "-o", f"-k {folder} -c listen_addresses='' -c fsync=off", "start")
        try:
            db = psycopg.connect(host=folder, user="postgres", dbname="postgres", autocommit=True)
            db.execute((ROOT / "tests/database/supabase_stub.sql").read_text())
            for f in sorted((ROOT / "supabase/migrations").glob("*.sql")):
                db.execute(f.read_text())
            db.execute("update private.launch set open_to_all = true")  # the invite list has its own tests
            yield db
            db.close()
        finally:
            run("pg_ctl", "-D", f"{folder}/data", "-m", "immediate", "stop")
    finally:
        shutil.rmtree(folder, ignore_errors=True)


class Person:
    """Someone talking to the database the way a phone does: with their own sign-in and nothing more."""

    def __init__(self, db, user=None):
        self.db, self.user = db, user

    def ask(self, sql, *args):
        with self.db.transaction():
            self.db.execute("select set_config('request.jwt.claims', %s, true)", [json.dumps({"sub": str(self.user)}) if self.user else ""])
            self.db.execute("set local role " + ("authenticated" if self.user else "anon"))
            cur = self.db.execute(sql, args)
            return cur.fetchall() if cur.description else cur.rowcount

    def push(self, shop, *changes, copy=None):
        return self.ask("select public.push(%s, %s::jsonb, %s)", shop, json.dumps(changes), copy)[0][0]

    def pull(self, shop, since=0, most=500, copy=None):
        keys = ["store", "id", "data", "deleted", "qty", "seq"]
        return [dict(zip(keys, r)) for r in self.ask("select * from public.pull(%s, %s, %s, %s)", shop, since, most, copy)]


def put(store, id, **data):
    return {"store": store, "id": id, "data": {"id": id, **data}}


BOOK = [
    put("customers", "c1", name="Akosua", phone="0240000001"),
    put("items", "i1", name="Rice", cost=300, price=360),
    put("stock_moves", "m1", itemId="i1", change=10),
    put("sales", "s1", customerId="c1", item="Rice", price=360, soldOn="2026-12-25"),
    put("payments", "p1", saleId="s1", amount=100, paidOn="2026-12-25"),
    put("settings", "shop", shopName="Akosua Ventures"),
    put("history", "h1", at="2026-12-25T10:00:00Z", action="Sale recorded", what="Rice"),
]


@pytest.fixture
def sign_up(server):
    def make(shop_name="A shop", book=BOOK):
        user = uuid.uuid4()
        server.execute("insert into auth.users values (%s, %s)", [user, "x@example.com"])
        p = Person(server, user)
        p.shop = p.ask("select public.create_shop(%s)", shop_name)[0][0]
        if book:
            p.push(p.shop, *book)
            server.execute("insert into storage.objects (bucket_id, name) values ('photos', %s)", [f"{p.shop}/i1.jpg"])
        return p
    return make


@pytest.fixture
def ama(sign_up):
    return sign_up("Ama's shop")


@pytest.fixture
def kofi(sign_up):
    return sign_up("Kofi's shop")


@pytest.fixture
def stranger(server):
    return Person(server)
