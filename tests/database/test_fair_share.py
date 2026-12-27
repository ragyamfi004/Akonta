"""One shop can't slow the database down, or fill it up, for the others."""
import pytest
from psycopg import errors
from conftest import BOOK, put


def refused(code, ask):
    with pytest.raises(errors.Error) as e:
        ask()
    assert e.value.sqlstate == code


@pytest.fixture
def limits(server):
    def change(**to):
        server.execute("update private.limits set " + ", ".join(f"{k} = %s" for k in to), list(to.values()))
    yield change
    change(burst=300, per_second=2, space=50_000_000, photos=300)


def used(server, shop):
    return server.execute("select bytes from private.usage where shop_id = %s", [shop]).fetchone()[0]


def really(server, shop):
    tables = ["customers", "items", "sales", "payments", "settings", "history", "stock_moves"]
    return sum(server.execute(f"select coalesce(sum(octet_length(data::text) + 200), 0) from public.{t} where shop_id = %s", [shop]).fetchone()[0] for t in tables)


def test_a_shop_that_asks_too_much_waits_and_the_others_do_not(ama, kofi, server, limits):
    limits(burst=5, per_second=0.001)
    server.execute("delete from private.buckets")
    for _ in range(5):
        ama.pull(ama.shop)
    refused("PT429", lambda: ama.pull(ama.shop))
    refused("PT429", lambda: ama.push(ama.shop, put("customers", "c2", name="Efua")))
    assert len(kofi.pull(kofi.shop)) == 6


def test_the_allowance_fills_up_again_but_never_past_the_brim(ama, server, limits):
    limits(burst=3, per_second=1)
    server.execute("update private.buckets set tokens = 0, at = now() - interval '2.5 seconds' where user_id = %s", [ama.user])
    ama.pull(ama.shop); ama.pull(ama.shop)  # 2.5 seconds at 1 a second pay for two
    refused("PT429", lambda: ama.pull(ama.shop))
    server.execute("update private.buckets set tokens = 0, at = now() - interval '1 day' where user_id = %s", [ama.user])
    for _ in range(3):
        ama.pull(ama.shop)
    refused("PT429", lambda: ama.pull(ama.shop))


def test_asking_for_another_shop_uses_your_own_allowance(ama, kofi, server):
    before = server.execute("select tokens from private.buckets where user_id = %s", [ama.user]).fetchone()
    assert kofi.pull(ama.shop) == []
    assert server.execute("select tokens from private.buckets where user_id = %s", [ama.user]).fetchone() == before


def test_the_count_is_what_is_really_stored(ama, server):
    ama.push(ama.shop, *BOOK)  # again: nothing new
    ama.push(ama.shop, put("customers", "c1", name="Akosua Mensah", note="Pays on Fridays"), put("stock_moves", "m2", itemId="i1", change=-1))
    ama.push(ama.shop, {"store": "payments", "id": "p1", "deleted": True})
    assert used(server, ama.shop) == really(server, ama.shop)


def test_a_full_shop_keeps_its_book_and_can_still_delete(ama, kofi, server, limits):
    before = ama.pull(ama.shop)
    limits(space=used(server, ama.shop) + 100)
    refused("PT413", lambda: ama.push(ama.shop, put("customers", "c2", name="Efua")))
    # writing to the table directly doesn't get around it
    refused("PT413", lambda: ama.ask("insert into public.history (shop_id, id, data) values (%s, 'h2', '{}')", ama.shop))
    assert ama.pull(ama.shop) == before
    assert used(server, ama.shop) == really(server, ama.shop)
    ama.push(ama.shop, {"store": "payments", "id": "p1", "deleted": True})


def test_one_shop_can_be_given_more_room(ama, server, limits):
    limits(space=1)
    refused("PT413", lambda: ama.push(ama.shop, put("customers", "c2", name="Efua")))
    server.execute("update private.usage set space = 1000000 where shop_id = %s", [ama.shop])
    ama.push(ama.shop, put("customers", "c2", name="Efua"))


def test_photos_have_a_limit(ama, kofi, limits):
    limits(photos=2)
    add = lambda p, n: p.ask("insert into storage.objects (bucket_id, name) values ('photos', %s)", f"{p.shop}/{n}.jpg")
    add(ama, "i2")
    refused("42501", lambda: add(ama, "i3"))
    add(kofi, "i2")


def test_nobody_can_see_or_change_the_limits(ama, stranger):
    for p in (ama, stranger):
        for t in ("limits", "buckets", "usage"):
            refused("42501", lambda: p.ask(f"select * from private.{t}"))
            refused("42501", lambda: p.ask(f"delete from private.{t}"))


def test_a_deleted_account_leaves_no_counts(ama, server):
    ama.ask("select public.delete_account()")
    assert server.execute("select count(*) from private.usage where shop_id = %s", [ama.shop]).fetchone()[0] == 0
    assert server.execute("select count(*) from private.buckets where user_id = %s", [ama.user]).fetchone()[0] == 0
