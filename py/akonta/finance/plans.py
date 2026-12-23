"""Instalment plans: split what is left after the deposit into equal payments with due dates.
MATH 363: a zero-interest annuity, paid at the end of each period.
"""
from datetime import date, timedelta
from calendar import monthrange

from akonta.core import Result, round_money, cedis


def add_months(start: date, months: int) -> date:
    """Same day of the month, `months` later. 31 Jan + 1 month = 28 or 29 Feb."""
    month_index = start.month - 1 + months
    year, month = start.year + month_index // 12, month_index % 12 + 1
    return date(year, month, min(start.day, monthrange(year, month)[1]))


def instalment_plan(price: float, deposit: float, count: int, first_due: str, every: str = "month") -> Result:
    """Equal monthly (or weekly, every="week") payments for what is left after the deposit.

    Each payment is (price − deposit) ÷ count, rounded to the pesewa.
    The last payment absorbs the rounding, so the plan adds up exactly.
    first_due is an ISO date such as "2027-01-22".
    """
    if price <= 0:
        raise ValueError("The price must be more than 0.")
    if deposit < 0 or deposit > price:
        raise ValueError("The deposit must be between 0 and the price.")
    if count < 1 or int(count) != count:
        raise ValueError("The number of payments must be a whole number, 1 or more.")
    if every not in ("month", "week"):
        raise ValueError("Payments are either monthly or weekly.")
    count = int(count)
    start = date.fromisoformat(first_due)

    left = round_money(price - deposit)
    each = round_money(left / count)
    last = round_money(left - each * (count - 1))
    table = [
        {"n": n + 1, "due": (add_months(start, n) if every == "month" else start + timedelta(weeks=n)).isoformat(), "amount": last if n == count - 1 else each}
        for n in range(count)
    ]
    steps = [
        f"Left to pay: price − deposit = {cedis(price)} − {cedis(deposit)} = {cedis(left)}",
        f"Each payment: {cedis(left)} ÷ {count} = {cedis(each)}",
    ]
    if last != each:
        steps.append(f"The last payment is {cedis(last)} so the plan adds up to exactly {cedis(left)}")
    steps.append(f"Due {every}ly from {table[0]['due']} to {table[-1]['due']}")
    return Result(
        answer=each,
        label=f"Each {every}ly payment",
        steps=steps,
        stats={"Left to pay": left, "Payments": count, "Last payment": last},
        table=table,
    )
