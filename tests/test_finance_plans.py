from pytest import approx, raises

from akonta.finance.plans import instalment_plan, add_months
from datetime import date


def test_phone_on_four_monthly_payments():
    # Hand-worked: GH₵1,700 phone, GH₵400 deposit, 4 payments → 1,300 ÷ 4 = 325 each
    r = instalment_plan(price=1_700, deposit=400, count=4, first_due="2027-01-22")
    assert r.answer == approx(325.00, abs=0.005)
    assert [row["due"] for row in r.table] == ["2027-01-22", "2027-02-22", "2027-03-22", "2027-04-22"]
    assert sum(row["amount"] for row in r.table) == approx(1_300.00, abs=0.005)


def test_rounding_goes_into_the_last_payment():
    # Hand-worked: 100 ÷ 3 = 33.33, 33.33, then 100 − 66.66 = 33.34
    r = instalment_plan(price=100, deposit=0, count=3, first_due="2027-01-01")
    assert [row["amount"] for row in r.table] == [33.33, 33.33, 33.34]


def test_month_end_dates_clamp():
    assert add_months(date(2027, 1, 31), 1) == date(2027, 2, 28)
    assert add_months(date(2027, 11, 30), 3) == date(2028, 2, 29)


def test_plan_rejects_deposit_above_price():
    with raises(ValueError, match="deposit"):
        instalment_plan(price=500, deposit=600, count=2, first_due="2027-01-01")


def test_weekly_plan_is_seven_days_apart():
    # 900 − 100 = 800 over 6 weeks: 133.33 × 5 and a last payment of 133.35; Christmas week crosses the new year
    r = instalment_plan(price=900, deposit=100, count=6, first_due="2027-12-28", every="week")
    assert [row["due"] for row in r.table] == ["2027-12-28", "2028-01-04", "2028-01-11", "2028-01-18", "2028-01-25", "2028-02-01"]
    assert r.answer == 133.33 and r.table[-1]["amount"] == 133.35
    assert r.label == "Each weekly payment"
