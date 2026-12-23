"""Patterns in the shop's own records. MATH 351 Linear Algebra.

    sales_forecast   a least-squares line through weekly sales: solve AᵀA·x = Aᵀy
    payer_groups     k-means: group customers by how they pay (steady, slow, risky)
    bought_together  co-occurrence: C = MᵀM, where M says which customer bought which item
"""
import math

from akonta.core import Result, round_money, cedis, fmt, round_to

MIN_WEEKS = 4


def sales_forecast(weekly: list[float]) -> Result:
    """Fit y = α + β·t to the weekly totals (t = 1 … n, oldest first) and read off week n + 1.

    Normal equations  [n   Σt ] [α]   [Σy ]
                      [Σt  Σt²] [β] = [Σty]   solved with Cramer's rule.
    The range is ± the typical miss (root mean square of the residuals).
    """
    n = len(weekly)
    if n < MIN_WEEKS or sum(1 for y in weekly if y > 0) < 3:
        raise ValueError(f"Not enough data yet: needs {MIN_WEEKS} weeks of sales with at least 3 busy weeks.")
    ts = range(1, n + 1)
    st, stt = sum(ts), sum(t * t for t in ts)
    sy, sty = sum(weekly), sum(t * y for t, y in zip(ts, weekly))
    det = n * stt - st * st
    alpha = (sy * stt - st * sty) / det
    beta = (n * sty - st * sy) / det
    fit = [alpha + beta * t for t in ts]
    miss = math.sqrt(sum((y - f) ** 2 for y, f in zip(weekly, fit)) / n)
    nxt = max(alpha + beta * (n + 1), 0)
    steps = [
        f"{n} weeks of sales, oldest first: {', '.join(fmt(y) for y in weekly)}",
        f"Normal equations: [{n} {st}; {st} {stt}]·[α β] = [{fmt(sy, 2)} {fmt(sty, 2)}]",
        f"Solved: α = {fmt(alpha, 2)}, β = {fmt(beta, 2)} (sales change by {cedis(beta)} a week)",
        f"Next week: {fmt(alpha, 2)} {'−' if beta < 0 else '+'} {fmt(abs(beta), 2)} × {n + 1} = {cedis(nxt)}, give or take {cedis(miss)}",
    ]
    return Result(answer=round_money(nxt), label="Likely sales next week", steps=steps,
                  stats={"Change a week": round_money(beta), "Give or take": round_money(miss)})


GROUPS = ["Steady", "Slow", "Risky"]
START = [(1.0, 0.0), (0.5, 0.25), (0.0, 0.75)]


def payer_groups(people: list[dict]) -> Result:
    """k-means with k = 3 on two numbers per customer:
        x = share of due payments made on time (0 to 1)
        y = average days late ÷ 60, capped at 1
    Start the three centres at steady (1, 0), slow (0.5, 0.25) and risky (0, 0.75); assign each
    customer to the nearest centre, move each centre to the average of its customers, repeat.
    people: [{"name", "on_time", "days_late"}]
    """
    pts = [(p["name"], float(p["on_time"]), min(float(p["days_late"]), 60) / 60) for p in people]
    if len(pts) < 3:
        raise ValueError("Not enough data yet: needs 3 customers with payments that have fallen due.")
    centres = list(START)
    assign: list[int] = []
    rounds = 0
    for rounds in range(1, 21):
        new = []
        for _, x, y in pts:
            d = [(x - cx) ** 2 + (y - cy) ** 2 for cx, cy in centres]
            new.append(d.index(min(d)))
        moved = []
        for k in range(3):
            mine = [(x, y) for (_, x, y), g in zip(pts, new) if g == k]
            moved.append((sum(x for x, _ in mine) / len(mine), sum(y for _, y in mine) / len(mine)) if mine else centres[k])
        if new == assign and moved == centres:
            break
        assign, centres = new, moved
    table = [{"name": name, "group": GROUPS[g], "on_time": round_to(x * 100), "days_late": round_to(y * 60, 1)}
             for (name, x, y), g in zip(pts, assign)]
    table.sort(key=lambda r: (GROUPS.index(r["group"]), r["name"]))
    counts = {g: sum(1 for r in table if r["group"] == g) for g in GROUPS}
    steps = [
        "Each customer is a point: (share paid on time, average days late)",
        "Start with three centres: steady (100%, 0 days), slow (50%, 15 days), risky (0%, 45 days)",
        f"Assign everyone to the nearest centre, move each centre to its group's average, repeat: settled after {rounds} round{'s' if rounds != 1 else ''}",
    ] + [f"{g}: {counts[g]} customer{'s' if counts[g] != 1 else ''}" + (f", centre {fmt(centres[k][0] * 100)}% on time, {fmt(centres[k][1] * 60, 1)} days late" if counts[g] else "")
         for k, g in enumerate(GROUPS)]
    return Result(answer=counts["Risky"], label="Risky payers", unit="", steps=steps,
                  stats={g: counts[g] for g in GROUPS}, table=table)


def bought_together(baskets: dict[str, list[str]]) -> Result:
    """M has a row per customer and a column per item (1 if they bought it). C = MᵀM counts,
    for every pair of items, how many customers bought both. Pairs bought by 2+ customers are
    suggestions: when someone buys one, offer the other.
    baskets: {customer: [item, item, ...]}
    """
    names: dict[str, str] = {}
    rows = []
    for items in baskets.values():
        seen = []
        for it in items:
            k = it.strip().lower()
            if k and k not in seen:
                seen.append(k)
                names.setdefault(k, it.strip())
        rows.append(seen)
    cols = sorted(names)
    if sum(1 for r in rows if len(r) >= 2) < 2:
        raise ValueError("Not enough data yet: needs 2 customers who each bought 2 or more different items.")
    m = [[1 if k in r else 0 for k in cols] for r in rows]
    c = [[sum(row[i] * row[j] for row in m) for j in range(len(cols))] for i in range(len(cols))]
    pairs = [{"a": names[cols[i]], "b": names[cols[j]], "customers": c[i][j]}
             for i in range(len(cols)) for j in range(i + 1, len(cols)) if c[i][j] >= 2]
    pairs.sort(key=lambda p: (-p["customers"], p["a"].lower(), p["b"].lower()))
    steps = [
        f"M: {len(rows)} customers × {len(cols)} items, 1 where a customer bought the item",
        "C = MᵀM: each entry counts the customers who bought both items",
        f"{len(pairs)} pair{'s' if len(pairs) != 1 else ''} bought together by 2 or more customers",
    ] + [f"{p['a']} + {p['b']}: {p['customers']} customers" for p in pairs[:5]]
    return Result(answer=len(pairs), label="Pairs to offer together", unit="", steps=steps,
                  stats={"Customers": len(rows), "Items": len(cols)}, table=pairs)
