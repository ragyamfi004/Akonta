"""Credit rules, collection routes and change. MATH 359 Discrete Mathematics.

    credit_rule   propositional logic: should this customer get more credit?
    best_route    the shortest loop from the shop through every area (checks every order)
    give_change   the fewest notes and coins for an amount (greedy, proved optimal by the tests)
"""
from itertools import permutations

from akonta.core import Result, round_money, cedis, fmt

YES, NO = "true", "false"


def credit_rule(owed: float, days_late: int, times_late: int, limit: float, late_days: int) -> Result:
    """Three statements about the customer, combined with AND / OR.

        p: they owe more than your limit
        q: a payment is at least `late_days` days late
        r: 3 or more earlier payments came late

        stop     if (p ∧ q) ∨ r
        careful  if ¬stop ∧ (p ∨ q)
        ok       otherwise
    answer: 0 = ok, 1 = careful, 2 = stop
    """
    if limit <= 0 or late_days <= 0:
        raise ValueError("The credit limit and the late-days rule must be more than 0.")
    p, q, r = owed > limit, days_late >= late_days, times_late >= 3
    stop = (p and q) or r
    careful = not stop and (p or q)
    t = lambda b: YES if b else NO
    steps = [
        f"p: owes more than {cedis(limit)}? {cedis(owed)} → {t(p)}",
        f"q: a payment is {late_days}+ days late? {days_late} days → {t(q)}",
        f"r: 3 or more payments came late before? {times_late} → {t(r)}",
        f"Stop credit if (p AND q) OR r: ({t(p)} AND {t(q)}) OR {t(r)} = {t(stop)}",
    ]
    if not stop:
        steps.append(f"Be careful if p OR q: {t(p)} OR {t(q)} = {t(careful)}")
    level = 2 if stop else 1 if careful else 0
    label = ["Credit is fine", "Be careful with more credit", "No more credit for now"][level]
    return Result(answer=level, label=label, unit="", steps=steps,
                  stats={"p": int(p), "q": int(q), "r": int(r)})


def _key(a: str, b: str) -> str:
    return "|".join(sorted([a, b]))


def best_route(areas: list[str], minutes: dict[str, float], start: str = "Shop") -> Result:
    """Leave the shop, visit every area once, come back. Tries every order and keeps the shortest.

    minutes maps "A|B" (the two names in alphabetical order) to travel minutes either way.
    Areas are tried in alphabetical order, so ties always give the same answer.
    """
    areas = sorted(dict.fromkeys(a.strip() for a in areas if a.strip()))
    if not areas:
        raise ValueError("Pick at least one area to visit.")
    if len(areas) > 8:
        raise ValueError("Pick 8 areas or fewer for one trip.")

    def leg(a: str, b: str) -> float:
        m = minutes.get(_key(a, b))
        if m is None or m < 0:
            raise ValueError(f"How many minutes from {a} to {b}?")
        return float(m)

    def total(order: tuple) -> float:
        stops = (start, *order, start)
        return sum(leg(stops[i], stops[i + 1]) for i in range(len(stops) - 1))

    best, best_total, tried = None, None, 0
    for order in permutations(areas):
        tried += 1
        t = total(order)
        if best_total is None or t < best_total - 1e-9:
            best, best_total = order, t
    listed = total(tuple(areas))
    worst = max(total(o) for o in permutations(areas))
    stops = (start, *best, start)
    table = [{"from": stops[i], "to": stops[i + 1], "minutes": leg(stops[i], stops[i + 1])} for i in range(len(stops) - 1)]
    steps = [
        f"{len(areas)} area{'s' if len(areas) != 1 else ''} can be visited in {tried} different orders",
        f"Each order was timed from {start} and back, using your travel minutes",
        f"Shortest: {' → '.join(stops)} = {fmt(best_total)} minutes",
        f"Longest order would take {fmt(worst)} minutes; you save {fmt(worst - best_total)}",
    ]
    return Result(answer=best_total, label="Minutes for the whole trip", unit="min", steps=steps,
                  stats={"Orders checked": tried, "Alphabetical order": listed, "Longest order": worst}, table=table)


# Ghana cedi notes and coins, in pesewas
DENOMINATIONS = [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 1]


def _name(p: int) -> str:
    return f"GH₵{p // 100}" if p >= 100 else f"{p}p"


def give_change(price: float, paid: float) -> Result:
    """Change = paid − price, made with the fewest notes and coins.

    Greedy: always hand over the biggest note or coin that still fits. For the cedi this is
    always the fewest pieces (tests/test_logic.py checks every amount up to GH₵50 against
    dynamic programming).
    """
    if price < 0 or paid <= 0:
        raise ValueError("Enter the price and the amount paid.")
    if paid < price - 0.004:
        raise ValueError(f"They paid {cedis(paid)}, which is less than {cedis(price)}.")
    change = round_money(paid - price)
    left = round(change * 100)
    table, steps = [], [f"Change: {cedis(paid)} − {cedis(price)} = {cedis(change)}"]
    for d in DENOMINATIONS:
        n = left // d
        if n:
            table.append({"piece": _name(d), "count": n})
            steps.append(f"{n} × {_name(d)} = {cedis(n * d / 100)}, leaving {cedis((left - n * d) / 100)}")
            left -= n * d
    pieces = sum(r["count"] for r in table)
    if not table:
        steps.append("No change needed")
    return Result(answer=pieces, label="Notes and coins", unit="", steps=steps,
                  stats={"Change": change}, table=table)


def fewest_pieces(pesewas: int) -> int:
    """Dynamic programming: the true fewest pieces for an amount. Used to prove greedy is right."""
    best = [0] + [10 ** 9] * pesewas
    for a in range(1, pesewas + 1):
        best[a] = 1 + min(best[a - d] for d in DENOMINATIONS if d <= a)
    return best[pesewas]
