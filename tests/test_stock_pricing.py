from pytest import approx, raises

from akonta.stock.pricing import lowest_safe_price, profit_check, waiting_cost


def test_lowest_safe_price_samsung_example():
    # Hand-worked: cost 1,450, 15% target → 1,667.50.
    # Financed 1,667.50 − 400 = 1,267.50; waiting = 1,267.50 × 1% × 2.5 = 31.69
    # 1,699.19 rounded up to the next GH₵50 = 1,700
    r = lowest_safe_price(cost=1_450, target_margin=0.15, deposit=400, count=4, yearly_rate=0.12)
    assert r.stats["Cost of waiting"] == approx(31.69, abs=0.005)
    assert r.answer == 1_700


def test_cash_sale_has_no_waiting_cost():
    assert waiting_cost(price=500, deposit=0, count=0, yearly_rate=0.12) == 0


def test_profit_check_on_a_thin_price():
    # Hand-worked: price 1,600, waiting = 1,200 × 1% × 2.5 = 30; profit = 150 − 30 = 120 (8.28%)
    r = profit_check(cost=1_450, price=1_600, deposit=400, count=4, yearly_rate=0.12)
    assert r.answer == approx(120.00, abs=0.005)
    assert r.stats["Margin (%)"] == approx(8.28, abs=0.005)


def test_small_prices_round_to_the_cedi():
    r = lowest_safe_price(cost=40, target_margin=0.2, deposit=0, count=0)
    assert r.answer == 48


def test_rejects_zero_cost():
    with raises(ValueError, match="more than 0"):
        lowest_safe_price(cost=0, target_margin=0.1, deposit=0, count=0)


def test_weekly_waiting_is_cheaper_than_monthly():
    # 8 weekly payments: financed 1,200 × 12% × 7 ÷ 365 × 4.5 = 12.43, against 4 months: 1,200 × 1% × 2.5 = 30.00
    assert waiting_cost(1_600, 400, 8, 0.12, "week") == approx(12.43, abs=0.005)
    assert waiting_cost(1_600, 400, 4, 0.12) == approx(30.00, abs=0.005)
