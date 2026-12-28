"""Does the online copy hold the same book as the phone, whatever order things arrive in?"""
import pytest
from psycopg import errors
from conftest import BOOK, put


def item(p):
    return next(r for r in p.pull(p.shop) if r["store"] == "items")


def test_a_second_phone_gets_the_whole_book(ama):
    got = {(r["store"], r["id"]): r["data"] for r in ama.pull(ama.shop)}
    assert got == {(c["store"], c["id"]): c["data"] for c in BOOK}
    assert item(ama)["qty"] == 10


def test_sending_the_same_changes_twice_changes_nothing(ama):
    before, at = ama.pull(ama.shop), ama.push(ama.shop)
    ama.push(ama.shop, *BOOK)
    assert ama.pull(ama.shop, at) == []  # the other phone has nothing new to fetch
    assert ama.pull(ama.shop) == before


def test_pull_gives_only_what_is_new(ama):
    seen = ama.push(ama.shop)
    ama.push(ama.shop, put("payments", "p2", saleId="s1", amount=50, paidOn="2026-12-26"))
    assert [r["id"] for r in ama.pull(ama.shop, seen)] == ["p2"]


def test_pulling_in_small_pieces_misses_nothing(ama):
    got, since = [], 0
    while page := ama.pull(ama.shop, since, 2):
        got += page
        since = page[-1]["seq"]
    assert got == ama.pull(ama.shop)


def test_a_sale_and_its_deposit_arrive_together_or_not_at_all(ama):
    before = ama.pull(ama.shop)
    with pytest.raises(errors.CheckViolation):
        ama.push(ama.shop, put("sales", "s2", customerId="c1", item="Oil", price=90, soldOn="2026-12-25"),
                 put("payments", "p2", saleId="s2", amount=-5, paidOn="2026-12-25"))
    assert ama.pull(ama.shop) == before


def test_no_payment_without_its_sale(ama):
    with pytest.raises(errors.ForeignKeyViolation):
        ama.push(ama.shop, put("payments", "p9", saleId="nothing", amount=5, paidOn="2026-12-25"))


def test_order_inside_a_push_does_not_matter(sign_up):
    p = sign_up(book=None)
    p.push(p.shop, *reversed(BOOK))
    assert len(p.pull(p.shop)) == 7


def test_two_phones_selling_offline_both_come_off_the_stock(ama):
    # 10 bags; one phone sells 1, the other sells 2: 10 - 1 - 2 = 7
    ama.push(ama.shop, put("stock_moves", "phone1-a", itemId="i1", change=-1))
    ama.push(ama.shop, put("stock_moves", "phone2-a", itemId="i1", change=-2))
    ama.push(ama.shop, put("stock_moves", "phone2-a", itemId="i1", change=-2))  # sent again after a dropped connection
    assert item(ama)["qty"] == 7


def test_editing_an_item_leaves_its_count_alone(ama):
    ama.push(ama.shop, put("items", "i1", name="Rice 5kg", cost=300, price=380))
    assert item(ama)["qty"] == 10 and item(ama)["data"]["price"] == 380


def test_a_phone_cannot_set_the_count_directly(ama):
    with pytest.raises(errors.InsufficientPrivilege):
        ama.ask("update public.items set qty = 999")
    with pytest.raises(errors.CheckViolation):
        ama.push(ama.shop, put("items", "i1", name="Rice", qty=999))


def test_delete_wipes_the_details_and_undo_brings_them_back(ama):
    seen = ama.push(ama.shop)
    ama.push(ama.shop, {"store": "payments", "id": "p1", "deleted": True})
    gone, = ama.pull(ama.shop, seen)
    assert (gone["deleted"], gone["data"]) == (True, {})
    ama.push(ama.shop, BOOK[4])
    back, = ama.pull(ama.shop, seen)
    assert (back["deleted"], back["data"]["amount"]) == (False, 100)


def test_deleting_something_never_sent_is_fine(ama):
    seen = ama.push(ama.shop)
    assert ama.push(ama.shop, {"store": "sales", "id": "never-sent", "deleted": True}) == seen


def test_history_and_stock_moves_cannot_be_rewritten(ama):
    ama.push(ama.shop, put("history", "h1", at="x", action="Changed later", what="x"))
    assert next(r for r in ama.pull(ama.shop) if r["store"] == "history")["data"]["action"] == "Sale recorded"
    for table in ("history", "stock_moves"):
        with pytest.raises(errors.InsufficientPrivilege):
            ama.ask(f"update public.{table} set data = '{{}}'")


def test_the_pin_backup_password_and_photos_never_go_in_a_record(ama):
    for change in (put("settings", "shop", pin={"hash": "x"}), put("settings", "shop", backupLock={}), put("settings", "shop", backupOpen="x"), put("items", "i1", name="Rice", photo="data:image/jpeg;base64,xx")):
        with pytest.raises(errors.CheckViolation):
            ama.push(ama.shop, change)


@pytest.mark.parametrize("change", [
    put("payments", "p2", saleId="s1", amount="NaN", paidOn="2026-12-25"),
    put("payments", "p2", saleId="s1", paidOn="2026-12-25"),
    put("payments", "p2", saleId="s1", amount=5, paidOn="soon"),
    put("sales", "s2", item="Oil", price=5, soldOn="2026-12-25"),
    put("sales", "s2", customerId="c1", item="Oil", price="Infinity", soldOn="2026-12-25"),
    put("customers", "c2"),
    {"store": "customers", "id": "c2", "data": {"id": "other", "name": "x"}},
    put("customers", "c2", name="x" * 70000),
])
def test_damaged_records_are_refused(ama, change):
    with pytest.raises(errors.CheckViolation):
        ama.push(ama.shop, change)


def test_too_many_changes_or_an_unknown_kind_are_refused(ama):
    with pytest.raises(errors.RaiseException):
        ama.push(ama.shop, *[put("customers", f"c{i}", name="x") for i in range(501)])
    with pytest.raises(errors.RaiseException):
        ama.push(ama.shop, put("members", "x", role="owner"))


def test_deleting_a_shop_removes_everything_in_it_and_nothing_else(server, ama, kofi):
    ama.ask("select public.delete_shop(%s)", ama.shop)
    for t in ("customers", "items", "sales", "payments", "settings", "history", "stock_moves", "members"):
        assert server.execute(f"select count(*) from public.{t} where shop_id = %s", [ama.shop]).fetchone()[0] == 0
    assert len(kofi.pull(kofi.shop)) == 7


def test_a_person_can_have_five_shops_at_most(ama):
    for n in range(4):
        ama.ask("select public.create_shop(%s)", f"Branch {n}")
    with pytest.raises(errors.RaiseException):
        ama.ask("select public.create_shop('One more')")


# ---------- an older copy is put back (the phones' side is in tests/js/sync.test.mjs) ----------
CLAIM = "select public.claim_copy(%s, %s, %s, %s, %s)"
RESTORED = "PT409"


def test_phones_are_told_that_an_older_copy_was_put_back(server, ama, kofi):
    assert ama.ask(CLAIM, ama.shop, 5, None, 0, "phone-a") == [({"copy": None},)]  # nothing happened yet
    seen = ama.push(ama.shop)
    with server.transaction(force_rollback=True):
        assert server.execute("select private.mark_restored()").fetchone()[0] >= 2
        for call in (lambda: ama.pull(ama.shop), lambda: ama.push(ama.shop, BOOK[0])):
            with pytest.raises(errors.Error) as e, server.transaction():
                call()
            assert e.value.sqlstate == RESTORED
        ask = lambda upto, phone, restore=None: ama.ask(CLAIM, ama.shop, upto, restore, upto, phone)[0][0]
        behind, ahead, again, late = ask(seen, "phone-b"), ask(seen + 3, "phone-a"), ask(seen + 3, "phone-a"), ask(seen + 1, "phone-b")
        assert [x["newest"] for x in (behind, ahead, again, late)] == [False, True, True, False]
        assert behind["copy"] != ahead["copy"] == again["copy"] == late["copy"]
        assert len(ama.pull(ama.shop, copy=ahead["copy"])) == 7
        with pytest.raises(errors.Error), server.transaction():
            ama.push(ama.shop, copy=behind["copy"])  # stopped half way, and looks again


def test_nobody_else_can_ask_about_or_mark_a_copy(ama, kofi, stranger):
    for p in (ama, stranger):
        for sql in ("select private.mark_restored()", "select * from private.copies", "delete from private.copies"):
            with pytest.raises(errors.InsufficientPrivilege):
                p.ask(sql)
        with pytest.raises(errors.InsufficientPrivilege):
            p.ask(CLAIM, kofi.shop, 9, None, 0, "x")
