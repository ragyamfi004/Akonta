"""Best price, budget split and reordering. MATH 355 Calculus of Several Variables: set the
derivative to zero, check it is a maximum or minimum, and spend a limited budget where each
cedi earns the most.

    best_price    the price that makes the most profit, from two prices you have tried
    budget_split  how to spend a small restock budget across products
    reorder_plan  how many to order each time, and when (economic order quantity)
"""
import math

from akonta.core import Result, round_money, cedis, fmt, round_to
from akonta.stock.pricing import clean_step


def best_price(cost: float, price1: float, qty1: float, price2: float, qty2: float) -> Result:
    """Demand is a straight line through your two tries:  q = a − b·p.
    Weekly profit  P(p) = (p − c)(a − b·p).  P'(p) = a − 2b·p + b·c = 0  gives  p* = (a + b·c) ÷ 2b.
    P''(p) = −2b < 0, so p* is a maximum. The price is then rounded to a clean step.
    """
    if cost <= 0:
        raise ValueError("What you paid must be more than 0.")
    if price1 <= 0 or price2 <= 0 or qty1 < 0 or qty2 < 0:
        raise ValueError("Enter two prices and how many you sold at each.")
    if price1 == price2:
        raise ValueError("Use two different prices.")
    (p1, q1), (p2, q2) = sorted([(price1, qty1), (price2, qty2)])
    if q2 >= q1:
        raise ValueError("At the higher price you sold as many or more, so there's no top to find. Try a higher price.")
    b = (q1 - q2) / (p2 - p1)
    a = q1 + b * p1
    raw = (a + b * cost) / (2 * b)
    if raw <= cost:
        raise ValueError("Even the best price is below what you paid. Look for a cheaper supplier.")
    step = clean_step(raw)
    price = round_to(raw / step) * step
    qty = max(a - b * price, 0)
    profit = (price - cost) * qty
    now = max((p1 - cost) * q1, (p2 - cost) * q2)
    steps = [
        f"Sales fall by {fmt(b, 3)} a week for each extra cedi: q = {fmt(a, 2)} − {fmt(b, 3)}·p",
        f"Weekly profit P(p) = (p − {fmt(cost, 2)})({fmt(a, 2)} − {fmt(b, 3)}·p)",
        f"P'(p) = 0 when p = ({fmt(a, 2)} + {fmt(b, 3)} × {fmt(cost, 2)}) ÷ (2 × {fmt(b, 3)}) = {cedis(raw)}",
        f"P''(p) = −2 × {fmt(b, 3)} is negative, so this is the top of the hill",
        f"Rounded to the nearest GH₵{step}: {cedis(price)}, selling about {fmt(qty, 1)} a week for {cedis(profit)} profit",
    ]
    return Result(answer=float(price), label="Best price", steps=steps,
                  stats={"Sales a week": round_to(qty, 1), "Profit a week": round_money(profit),
                         "Best of your two tries": round_money(now)})


def budget_split(budget: float, items: list[dict]) -> Result:
    """Spend the budget where each cedi earns the most profit first.

    items: [{"name", "cost", "price", "most"}] where "most" is how many you could sell.
    Rank by profit per cedi spent (price − cost) ÷ cost, then buy as many of the best as you
    can sell or afford, then the next. Like a Lagrange multiplier, the last cedi spent goes
    where its return is still highest.
    """
    if budget <= 0:
        raise ValueError("The budget must be more than 0.")
    rows = []
    for it in items:
        name = str(it.get("name", "")).strip()
        cost, price, most = float(it.get("cost") or 0), float(it.get("price") or 0), int(it.get("most") or 0)
        if not name or cost <= 0 or price <= 0 or most <= 0:
            continue
        rows.append({"name": name, "cost": cost, "price": price, "most": most, "rate": (price - cost) / cost})
    if not rows:
        raise ValueError("Add at least one product with its cost, price and how many you could sell.")
    rows.sort(key=lambda r: (-r["rate"], r["name"]))
    left, table = budget, []
    steps = ["Best return per cedi first: " + ", ".join(f"{r['name']} {fmt(r['rate'] * 100, 0)}%" for r in rows)]
    for r in rows:
        if r["rate"] <= 0:
            steps.append(f"Skip {r['name']}: it makes no profit")
            continue
        n = min(r["most"], int(math.floor(round(left / r["cost"], 6))))
        if n <= 0:
            continue
        spend = n * r["cost"]
        left -= spend
        table.append({"name": r["name"], "units": n, "spend": round_money(spend), "profit": round_money(n * (r["price"] - r["cost"]))})
        steps.append(f"{r['name']}: {n} × {cedis(r['cost'])} = {cedis(spend)}, {cedis(left)} left")
    profit = sum(t["profit"] for t in table)
    steps.append(f"Expected profit when it all sells: {cedis(profit)}")
    return Result(answer=round_money(profit), label="Expected profit", steps=steps,
                  stats={"Spent": round_money(budget - left), "Left over": round_money(left)}, table=table)


def reorder_plan(weekly_units: float, unit_cost: float, trip_cost: float, yearly_rate: float, lead_days: int) -> Result:
    """Economic order quantity. A year's cost of restocking with orders of Q units:
        C(Q) = (D ÷ Q)·S + (Q ÷ 2)·H
    D = yearly sales, S = cost of one restock trip, H = cost of keeping one unit a year.
    C'(Q) = −D·S ÷ Q² + H ÷ 2 = 0  gives  Q* = √(2·D·S ÷ H). C''(Q) > 0, so it's a minimum.
    Reorder when stock falls to what sells while you wait for the order, plus half again for safety.
    """
    if weekly_units <= 0 or unit_cost <= 0 or trip_cost <= 0:
        raise ValueError("Enter weekly sales, the cost of one unit and the cost of one restock trip.")
    if yearly_rate <= 0:
        raise ValueError("The yearly rate must be more than 0.")
    if lead_days < 0:
        raise ValueError("Days to arrive can't be negative.")
    d = weekly_units * 52
    h = unit_cost * yearly_rate
    raw = math.sqrt(2 * d * trip_cost / h)
    q = max(1, int(round_to(raw)))
    point = math.ceil(round(weekly_units / 7 * lead_days * 1.5, 6))
    weeks = q / weekly_units
    yearly = d / q * trip_cost + q / 2 * h
    steps = [
        f"Yearly sales D = {fmt(weekly_units, 1)} × 52 = {fmt(d)}; keeping one a year H = {cedis(unit_cost)} × {fmt(yearly_rate * 100, 1)}% = {cedis(h)}",
        f"C(Q) = (D ÷ Q) × {cedis(trip_cost)} + (Q ÷ 2) × {cedis(h)}",
        f"C'(Q) = 0 when Q = √(2 × {fmt(d)} × {fmt(trip_cost, 2)} ÷ {fmt(h, 2)}) = {fmt(raw, 1)}",
        f"Order {q} at a time, about every {fmt(weeks, 1)} weeks",
        f"Reorder when you have {point} left: {fmt(weekly_units / 7, 2)} a day × {lead_days} days to arrive, plus half for safety",
    ]
    return Result(answer=q, label="Order this many each time", unit="", steps=steps,
                  stats={"Reorder at": point, "Weeks between orders": round_to(weeks, 1), "Yearly restock cost": round_money(yearly)})
