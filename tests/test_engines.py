"""Hand-worked checks for the maths features. Each expected number was worked out on paper first."""
from pytest import approx, raises

from akonta.core import cedis
from akonta.finance.credit import weekly_plan, credit_cost, supplier_discount
from akonta.routes.logic import credit_rule, best_route, give_change, fewest_pieces, DENOMINATIONS
from akonta.solvers.analysis import break_even_sales, will_it_clear
from akonta.stock.optimise import best_price, budget_split, reorder_plan
from akonta.forecast.patterns import sales_forecast, payer_groups, bought_together


def test_a_loss_is_written_with_a_minus_sign():
    assert cedis(-30) == "−GH₵30.00"


# ---- MATH 363 ----
def test_weekly_plan_rounds_up_to_whole_cedis():
    # 1,000 ÷ 3 = 333.33 → 334, 334, then 1,000 − 668 = 332
    r = weekly_plan(1000, 3, "2027-01-01")
    assert [row["amount"] for row in r.table] == [334, 334, 332]
    assert [row["due"] for row in r.table] == ["2027-01-01", "2027-01-08", "2027-01-15"]


def test_weekly_plan_tiny_balance_falls_back_to_pesewas():
    # 2.50 ÷ 4: whole cedis would leave nothing for the last week, so 0.63 × 3 + 0.61
    r = weekly_plan(2.5, 4, "2027-01-01")
    assert [row["amount"] for row in r.table] == [0.63, 0.63, 0.63, 0.61]


def test_credit_cost_simple_interest():
    # 1,500 × 12% × 60/365 = 29.589…
    assert credit_cost(1500, 60, 0.12).answer == 29.59


def test_supplier_discount_two_ten_net_thirty():
    # "2/10 net 30" on GH₵5,000: save 100; 4,900 × 12% × 20/365 = 32.22; gain 67.78
    # As a yearly rate: 0.02/0.98 × 365/20 = 37.2%
    r = supplier_discount(5000, 0.02, 10, 30, 0.12)
    assert r.answer == 67.78 and r.label == "Take the discount"
    assert r.stats["Discount as a yearly rate (%)"] == 37.2


def test_small_discount_is_not_worth_paying_early():
    # 0.5% for 60 days early is about 3% a year, below a 25% value of money
    assert supplier_discount(800, 0.005, 0, 60, 0.25).label == "Pay later"


# ---- MATH 359 ----
def test_credit_rule_truth_table():
    stop, careful, ok = 2, 1, 0
    assert credit_rule(1200, 20, 0, 1000, 14).answer == stop      # p ∧ q
    assert credit_rule(1200, 2, 0, 1000, 14).answer == careful    # p only
    assert credit_rule(300, 20, 0, 1000, 14).answer == careful    # q only
    assert credit_rule(300, 2, 3, 1000, 14).answer == stop        # r alone is enough
    assert credit_rule(300, 2, 2, 1000, 14).answer == ok


def test_best_route_checks_every_order():
    # Shop→Adenta 15, Adenta→Madina 8, Madina→Legon 12, Legon→Shop 20: 55 minutes, best of 6 orders
    m = {"Madina|Shop": 10, "Adenta|Shop": 15, "Legon|Shop": 20, "Adenta|Madina": 8, "Legon|Madina": 12, "Adenta|Legon": 25}
    r = best_route(["Madina", "Adenta", "Legon"], m)
    assert r.answer == 55 and r.stats["Orders checked"] == 6
    assert [leg["to"] for leg in r.table] == ["Adenta", "Madina", "Legon", "Shop"]


def test_best_route_asks_for_missing_minutes():
    with raises(ValueError, match="How many minutes"):
        best_route(["Osu"], {})


def test_change_for_a_hundred():
    # 100 − 37.50 = 62.50 → 50 + 10 + 2 + 50p: 4 pieces
    r = give_change(37.5, 100)
    assert r.answer == 4
    assert [(row["piece"], row["count"]) for row in r.table] == [("GH₵50", 1), ("GH₵10", 1), ("GH₵2", 1), ("50p", 1)]


def test_greedy_change_is_always_the_fewest_pieces_up_to_fifty_cedis():
    # Dynamic programming finds the true minimum; greedy must match it for every amount.
    best = [0] + [10 ** 9] * 5000
    for a in range(1, 5001):
        best[a] = 1 + min(best[a - d] for d in DENOMINATIONS if d <= a)
        assert give_change(0, a / 100).answer == best[a], a
    # 3.88 = 2 + 1 + 0.50 + 0.20 + 0.10 + 0.05 + 3 × 0.01: 9 pieces
    assert fewest_pieces(388) == 9


# ---- MATH 353 ----
def test_break_even_by_bisection():
    # waiting per sale = 0.6 × 300 × 1% × 2.5 = 4.50; profit 55.50; 2,000 ÷ 55.50 = 36.04 → 37
    r = break_even_sales(2000, 300, 240, 0.6, 4, 0.12)
    assert r.answer == 37 and r.stats["Profit per sale"] == 55.5


def test_break_even_exactly_one_sale():
    assert break_even_sales(55.5, 300, 240, 0.6, 4, 0.12).answer == 1


def test_shrinking_payments_never_clear():
    # ratios 200/300, 150/200 → q = 0.708; future ≤ 150 × 0.708 / 0.292 = 363.70 < 900
    r = will_it_clear(900, [300, 200, 150])
    assert r.answer == 0 and r.stats["Most that will come"] == approx(363.70, abs=0.01)


def test_steady_payments_clear():
    assert will_it_clear(900, [300, 300]).answer == 3


def test_slowly_shrinking_payments_still_clear():
    # q = 0.913: next payments 228.25, 208.39, 190.26 → 626.90 ≥ 500 after 3
    assert will_it_clear(500, [300, 280, 250]).answer == 3


def test_will_it_clear_needs_two_payments():
    with raises(ValueError, match="Not enough"):
        will_it_clear(500, [300])


# ---- MATH 355 ----
def test_best_price_top_of_the_profit_hill():
    # Two tries: 30 a week at 100, 20 at 120 → q = 80 − 0.5p; P = (p − 80)(80 − 0.5p)
    # P' = 80 − p + 40 = 0 → p = 120 (P'' = −1 < 0)
    r = best_price(80, 100, 30, 120, 20)
    assert r.answer == 120 and r.stats["Profit a week"] == 800


def test_best_price_needs_falling_demand():
    with raises(ValueError):
        best_price(80, 100, 30, 120, 30)


def test_budget_goes_to_best_return_per_cedi_first():
    # Oil earns 33% per cedi, rice 20%: 20 oil = 600, then 8 rice = 400; profit 200 + 80
    r = budget_split(1000, [{"name": "Rice", "cost": 50, "price": 60, "most": 10},
                            {"name": "Oil", "cost": 30, "price": 40, "most": 20}])
    assert [(t["name"], t["units"]) for t in r.table] == [("Oil", 20), ("Rice", 8)]
    assert r.answer == 280


def test_economic_order_quantity():
    # D = 520, H = 6, S = 40: Q = √(2 × 520 × 40 ÷ 6) = 83.27 → 83; reorder at ⌈10/7 × 3 × 1.5⌉ = 7
    r = reorder_plan(10, 50, 40, 0.12, 3)
    assert r.answer == 83 and r.stats["Reorder at"] == 7


# ---- MATH 351 ----
def test_least_squares_forecast():
    # t = 1..6, y = 500 700 650 900 800 1000: β = (6·17450 − 21·4550)/(6·91 − 441) = 9150/105 = 87.14
    # α = (4550 − 21β)/6 = 453.33; week 7: 453.33 + 7 × 87.14 = 1,063.33
    r = sales_forecast([500, 700, 650, 900, 800, 1000])
    assert r.answer == approx(1063.33, abs=0.01) and r.stats["Change a week"] == approx(87.14, abs=0.01)


def test_forecast_says_when_there_is_not_enough_data():
    with raises(ValueError, match="Not enough data yet"):
        sales_forecast([900, 800, 500])


def test_payer_groups():
    r = payer_groups([{"name": "A", "on_time": 1, "days_late": 0}, {"name": "B", "on_time": 0.5, "days_late": 9},
                      {"name": "C", "on_time": 0, "days_late": 40}, {"name": "D", "on_time": 1, "days_late": 2}])
    assert {t["name"]: t["group"] for t in r.table} == {"A": "Steady", "D": "Steady", "B": "Slow", "C": "Risky"}


def test_bought_together_counts_shared_customers():
    # Case and charger were both bought by two customers; spelling and spaces don't matter
    r = bought_together({"k": ["Tecno", "Case", "Charger"], "a": ["Samsung", "case ", "Charger"], "y": ["Earbuds"]})
    assert r.table == [{"a": "Case", "b": "Charger", "customers": 2}]
