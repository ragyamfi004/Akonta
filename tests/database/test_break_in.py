"""Try to get into another shop's records. Every one of these must fail before sign-ups open."""
import uuid
import pytest
from psycopg import errors
from psycopg.types.json import Jsonb
from conftest import RECORDS, Person, put

BLOCKED = errors.InsufficientPrivilege


def everything(server, shop):
    """The whole shop as the database itself sees it, to prove an attack changed nothing."""
    rows = {t: server.execute(f"select * from public.{t} where shop_id = %s order by 1, 2", [shop]).fetchall() for t in RECORDS + ["members"]}
    return rows, server.execute("select * from public.shops where id = %s", [shop]).fetchall()


@pytest.mark.parametrize("table", RECORDS + ["members"])
def test_cannot_read_another_shop(ama, kofi, table):
    assert ama.ask(f"select * from public.{table} where shop_id = %s", ama.shop), "Ama must see her own, or this test proves nothing"
    assert ama.ask(f"select * from public.{table} where shop_id = %s", kofi.shop) == []
    assert {r[0] for r in ama.ask(f"select shop_id from public.{table}")} == {ama.shop}


def test_cannot_see_that_another_shop_exists(ama, kofi):
    assert [r[0] for r in ama.ask("select id from public.shops")] == [ama.shop]


def test_cannot_pull_another_shop(ama, kofi):
    assert len(ama.pull(ama.shop)) == 7
    assert ama.pull(kofi.shop) == []


@pytest.mark.parametrize("table", ["customers", "items", "sales", "payments", "settings"])
def test_cannot_change_another_shop(server, ama, kofi, table):
    before = everything(server, kofi.shop)
    assert ama.ask(f"update public.{table} set data = data || '{{\"x\": 1}}' where shop_id = %s", kofi.shop) == 0
    assert ama.ask(f"update public.{table} set data = data || '{{\"x\": 1}}'") == 1  # only her own
    assert everything(server, kofi.shop) == before


@pytest.mark.parametrize("table", ["customers", "items", "sales", "payments", "settings"])
def test_a_blind_change_touches_only_your_own_shop(server, ama, kofi, table):
    # with no "where", the database doesn't use the reading rule, so the changing rule must hold by itself
    before = everything(server, kofi.shop)
    assert ama.ask(f"update public.{table} set deleted = false") == 1
    assert ama.ask("update public.shops set name = 'All mine'") == 1
    assert everything(server, kofi.shop) == before


def test_cannot_rename_or_delete_another_shop(server, ama, kofi):
    before = everything(server, kofi.shop)
    assert ama.ask("update public.shops set name = 'Mine now' where id = %s", kofi.shop) == 0
    with pytest.raises(BLOCKED):
        ama.ask("select public.delete_shop(%s)", kofi.shop)
    assert everything(server, kofi.shop) == before


@pytest.mark.parametrize("table", RECORDS + ["members", "shops"])
def test_nobody_can_erase_rows_or_empty_a_table(ama, table):
    with pytest.raises(BLOCKED):
        ama.ask(f"delete from public.{table}")
    with pytest.raises(BLOCKED):
        ama.ask(f"truncate public.{table} cascade")


@pytest.mark.parametrize("change", [
    put("customers", "evil", name="Planted"), put("customers", "c1", name="Overwritten"),
    put("history", "evil", at="x", action="x"), put("stock_moves", "evil", itemId="i1", change=-10),
    {"store": "payments", "id": "p1", "deleted": True},
])
def test_cannot_push_into_another_shop(server, ama, kofi, change):
    before = everything(server, kofi.shop)
    with pytest.raises(BLOCKED):
        ama.push(kofi.shop, change)
    assert everything(server, kofi.shop) == before


@pytest.mark.parametrize("table", RECORDS)
def test_cannot_label_a_record_as_another_shops(server, ama, kofi, table):
    before = everything(server, kofi.shop)
    good = {"id": "evil", "name": "x", "customerId": "c1", "saleId": "s1", "itemId": "i1", "change": 1, "price": 1, "amount": 1, "soldOn": "2026-12-25", "paidOn": "2026-12-25"}
    if table == "settings":
        server.execute("delete from public.settings where shop_id = %s", [kofi.shop])
        before = everything(server, kofi.shop)
    row_id = "shop" if table == "settings" else "evil"
    if table in ("items", "settings"):
        good = {"id": row_id, "name": "x"}
    with pytest.raises(BLOCKED):
        ama.ask(f"insert into public.{table} (shop_id, id, data) values (%s, %s, %s)", kofi.shop, row_id, Jsonb(good))
    assert everything(server, kofi.shop) == before


def test_cannot_move_a_record_into_another_shop(ama, kofi):
    with pytest.raises(BLOCKED):
        ama.ask("update public.customers set shop_id = %s where id = 'c1'", kofi.shop)


def test_cannot_join_another_shop(ama, kofi):
    with pytest.raises(BLOCKED):
        ama.ask("insert into public.members (shop_id, user_id) values (%s, %s)", kofi.shop, ama.user)
    with pytest.raises(BLOCKED):
        ama.ask("update public.members set shop_id = %s", kofi.shop)


def test_a_sale_cannot_point_at_another_shops_customer(ama, kofi):
    kofi.push(kofi.shop, put("customers", "only-kofi", name="Yaw"))
    with pytest.raises(errors.ForeignKeyViolation):
        ama.push(ama.shop, put("sales", "s9", customerId="only-kofi", item="Rice", price=1, soldOn="2026-12-25"))


@pytest.mark.parametrize("table", RECORDS + ["members", "shops"])
def test_signed_out_people_get_nothing(stranger, ama, table):
    for sql in (f"select * from public.{table}", f"delete from public.{table}", f"update public.{table} set {'name' if table == 'shops' else 'shop_id'} = null", f"insert into public.{table} default values"):
        with pytest.raises(BLOCKED):
            stranger.ask(sql)


@pytest.mark.parametrize("call", ["create_shop('x')", "delete_shop(%s)", "push(%s, '[]')", "pull(%s)"])
def test_signed_out_people_cannot_call_anything(stranger, ama, call):
    with pytest.raises(BLOCKED):
        stranger.ask(f"select public.{call}", *([ama.shop] if "%s" in call else []))


def test_a_made_up_user_sees_nothing(server, ama):
    ghost = Person(server, uuid.uuid4())
    assert ghost.ask("select * from public.shops") == []
    assert ghost.pull(ama.shop) == []


def test_photos_stay_in_their_shop(server, ama, kofi, stranger):
    theirs = f"{kofi.shop}/i1.jpg"
    assert [r[0] for r in ama.ask("select name from storage.objects")] == [f"{ama.shop}/i1.jpg"]
    assert ama.ask("update storage.objects set name = %s where name = %s", f"{ama.shop}/stolen.jpg", theirs) == 0
    assert ama.ask("delete from storage.objects where name = %s", theirs) == 0
    for name in (f"{kofi.shop}/evil.jpg", "evil.jpg", f"x/{ama.shop}/evil.jpg"):
        with pytest.raises(BLOCKED):
            ama.ask("insert into storage.objects (bucket_id, name) values ('photos', %s)", name)
    with pytest.raises(BLOCKED):
        ama.ask("update storage.objects set name = %s", f"{kofi.shop}/moved.jpg")
    assert stranger.ask("select * from storage.objects") == []
    assert server.execute("select count(*) from storage.objects where name = %s", [theirs]).fetchone()[0] == 1


def test_every_table_and_function_is_guarded(server):
    """A table added later without rules fails here, before it can leak anything."""
    open_tables = server.execute("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p') and not relrowsecurity").fetchall()
    assert open_tables == []
    views = server.execute("select relname from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm')").fetchall()
    assert views == [], "views skip the shop rules unless security_invoker is set"
    callable_signed_out = server.execute("select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and has_function_privilege('anon', oid, 'execute')").fetchall()
    assert callable_signed_out == []


def test_deleting_an_account_takes_everything_of_theirs_and_nothing_else(server, ama, kofi):
    before = everything(server, kofi.shop)
    ama.ask("select public.delete_account()")
    assert server.execute("select count(*) from auth.users where id = %s", [ama.user]).fetchone()[0] == 0
    for table in RECORDS + ["members"]:
        assert server.execute(f"select count(*) from public.{table} where shop_id = %s", [ama.shop]).fetchone()[0] == 0
    assert everything(server, kofi.shop) == before


def test_signed_out_people_cannot_delete_accounts(stranger):
    with pytest.raises(BLOCKED):
        stranger.ask("select public.delete_account()")


@pytest.fixture
def invited_only(server):
    server.execute("update private.launch set open_to_all = false")
    server.execute("insert into private.testers (email) values ('ama@example.com')")
    server.execute("insert into private.tester_phones (phone) values ('233240000001')")
    yield
    server.execute("update private.launch set open_to_all = true")
    server.execute("delete from private.testers")
    server.execute("delete from private.tester_phones")


def join(server, email):
    return server.execute("insert into auth.users values (gen_random_uuid(), %s) returning id", [email]).fetchone()[0]


def test_only_invited_emails_can_create_an_account(server, invited_only):
    for email in ["kofi@example.com", "ama@example.com.evil.com", "", None]:
        with pytest.raises(BLOCKED):
            join(server, email)
    me = join(server, "Ama@Example.com")  # capital letters don't matter
    with pytest.raises(BLOCKED):  # nor can an invited person hand their place to another email
        server.execute("update auth.users set email = 'kofi@example.com' where id = %s", [me])


def test_only_invited_numbers_can_create_an_account(server, invited_only):
    add = "insert into auth.users (id, email, phone) values (gen_random_uuid(), %s, %s) returning id"
    for email, phone in [(None, "233240000002"), (None, "0240000001"), (None, ""), ("", None), ("ama@example.com", "233240000002"), ("kofi@example.com", "233240000001")]:
        with pytest.raises(BLOCKED):
            server.execute(add, [email, phone])
    me = server.execute(add, [None, "233240000001"]).fetchone()[0]
    for change in ["phone = '233240000002'", "email = 'kofi@example.com'", "phone = null"]:
        with pytest.raises(BLOCKED):
            server.execute(f"update auth.users set {change} where id = %s", [me])
    server.execute("delete from private.tester_phones")
    server.execute("update auth.users set phone = phone, email = email where id = %s", [me])  # signing in again still works after the list changes


def test_nobody_can_read_or_change_the_invite_list(ama, stranger):
    for person in [ama, stranger]:
        for sql in ["select * from private.testers", "select * from private.tester_phones", "insert into private.tester_phones (phone) values ('233240000002')", "insert into private.testers (email) values ('kofi@example.com')", "update private.launch set open_to_all = true"]:
            with pytest.raises(BLOCKED):
                person.ask(sql)


def test_a_table_or_function_added_later_starts_closed(server):
    """Even with no rules written for it, a new table gives nothing away."""
    with server.transaction(force_rollback=True):
        server.execute("create table public.forgotten (id serial, secret text); create function public.forgotten_call() returns int language sql as 'select 1'")
        for role in ("anon", "authenticated"):
            for right in ("select", "insert", "update", "delete", "truncate"):
                assert not server.execute("select has_table_privilege(%s, 'public.forgotten', %s)", [role, right]).fetchone()[0], f"{role} may {right}"
            assert not server.execute("select has_sequence_privilege(%s, 'public.forgotten_id_seq', 'usage')", [role]).fetchone()[0]
            assert not server.execute("select has_function_privilege(%s, 'public.forgotten_call()', 'execute')", [role]).fetchone()[0]
