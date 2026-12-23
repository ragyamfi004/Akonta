"""Closing in on answers step by step. MATH 353 Real Analysis: bisection (the nested interval
property) and geometric series (when does an infinite sum converge, and to what?).

    break_even_sales  how many sales a month cover your fixed costs, found by bisection
    will_it_clear     at the rate a customer is paying, will the debt ever be cleared?
"""
from akonta.core import Result, round_money, cedis, fmt, round_to
from akonta.stock.pricing import waiting_cost


def break_even_sales(fixed_costs: float, avg_price: float, avg_cost: float, credit_share: float,
                     avg_months: int, yearly_rate: float) -> Result:
    """The fewest sales a month whose profit covers rent, transport, wages and other fixed costs.

    Profit per sale m = price − cost − (share sold on credit) × (cost of waiting for it).
    We look for the smallest whole n with n × m ≥ fixed costs, by bisection: keep an interval
    [lo, hi] where lo is too few and hi is enough, and halve it until the two meet.
    """
    if fixed_costs <= 0:
        raise ValueError("Your monthly costs must be more than 0.")
    if avg_price <= 0 or avg_cost <= 0:
        raise ValueError("Enter your usual price and cost.")
    if not 0 <= credit_share <= 1:
        raise ValueError("The share sold on credit must be between 0% and 100%.")
    wait = credit_share * waiting_cost(avg_price, 0, avg_months, yearly_rate)
    m = avg_price - avg_cost - wait
    if m <= 0:
        raise ValueError("Each sale loses money after the cost of waiting, so no number of sales breaks even.")
    enough = lambda n: n * m >= fixed_costs - 1e-9
    steps = [f"Profit per sale: {cedis(avg_price)} − {cedis(avg_cost)} − {cedis(wait)} waiting = {cedis(m)}"]
    lo, hi = 0, 1
    while not enough(hi):
        lo, hi = hi, hi * 2
    steps.append(f"Start: {lo} sales is too few, {hi} sales is enough")
    table = []
    while hi - lo > 1:
        mid = (lo + hi) // 2
        ok = enough(mid)
        table.append({"try": mid, "profit": round_money(mid * m), "enough": ok})
        steps.append(f"Try {mid}: {cedis(mid * m)} → {'enough' if ok else 'too few'}, so the answer is between "
                     f"{lo if ok else mid} and {mid if ok else hi}")
        lo, hi = (lo, mid) if ok else (mid, hi)
    steps.append(f"The interval closed: {hi} sales a month cover {cedis(fixed_costs)}")
    return Result(answer=hi, label="Sales a month to break even", unit="", steps=steps,
                  stats={"Profit per sale": round_money(m), "Cost of waiting per sale": round_money(wait), "Steps": len(table)},
                  table=table)


def will_it_clear(balance: float, payments: list[float]) -> Result:
    """Will the customer's payments ever add up to what they owe?

    q = the average ratio between one payment and the one before (last 4 payments).
    If q is about 1 or more, payments are steady: the debt clears after balance ÷ last payment.
    If q < 1, payments shrink like a geometric series, and ALL future payments add up to at most
        a·q + a·q² + … = a·q ÷ (1 − q)
    If that is less than the balance, the debt never clears at this rate.
    answer: payments still needed, or 0 if it never clears.
    """
    if balance <= 0:
        raise ValueError("Nothing is owed.")
    pays = [p for p in payments if p > 0]
    if len(pays) < 2:
        raise ValueError("Not enough payments yet: needs at least 2.")
    recent = pays[-5:]
    ratios = [recent[i + 1] / recent[i] for i in range(len(recent) - 1)]
    q = round_to(sum(ratios) / len(ratios), 3)
    a = pays[-1]
    steps = [f"Last payments: {', '.join(cedis(p) for p in recent)}",
             f"Each payment is on average {fmt(q, 3)} × the one before"]
    if q >= 0.98:
        n, total = 0, 0.0
        while total < balance - 0.004:
            n += 1
            total += a
        steps.append(f"Steady payments of {cedis(a)}: {cedis(balance)} ÷ {cedis(a)} → {n} more payment{'s' if n != 1 else ''}")
        return Result(answer=n, label="More payments to clear", unit="", steps=steps,
                      stats={"Ratio q": q, "Never clears": 0, "Most that will come": round_money(a * n)})
    limit = a * q / (1 - q)
    steps.append(f"Shrinking payments: all future ones add up to at most {cedis(a)} × {fmt(q, 3)} ÷ (1 − {fmt(q, 3)}) = {cedis(limit)}")
    if limit < balance - 0.004:
        steps.append(f"That is less than the {cedis(balance)} owed, so at this rate {cedis(balance - limit)} would never be paid")
        return Result(answer=0, label="Never clears at this rate", unit="", steps=steps,
                      stats={"Ratio q": q, "Never clears": 1, "Most that will come": round_money(limit)})
    n, total, nxt = 0, 0.0, a
    while total < balance - 0.004 and n < 600:
        n += 1
        nxt *= q
        total += nxt
    steps.append(f"Enough to cover {cedis(balance)}, adding them up it takes {n} more payment{'s' if n != 1 else ''}")
    return Result(answer=n, label="More payments to clear", unit="", steps=steps,
                  stats={"Ratio q": q, "Never clears": 0, "Most that will come": round_money(limit)})
