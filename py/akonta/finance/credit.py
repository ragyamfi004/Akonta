"""What credit really costs the shop. MATH 363 Financial Mathematics: simple interest and
the time value of money.

    weekly_plan        split a balance into fair weekly payments
    credit_cost        what waiting N days for your money costs you
    supplier_discount  pay the supplier early for a discount, or pay later?
"""
import math
from datetime import date, timedelta

from akonta.core import Result, round_money, cedis, fmt, pct


def weekly_plan(balance: float, weeks: int, first_due: str) -> Result:
    """Equal weekly payments in whole cedis; the last one takes what is left.

    Each payment is the balance ÷ weeks, rounded UP to a whole cedi so it is easy to pay
    and the plan never runs longer than agreed. If that leaves nothing for the last week
    (tiny balances), the split falls back to exact pesewas.
    """
    if balance <= 0:
        raise ValueError("The balance must be more than 0.")
    if weeks < 1 or int(weeks) != weeks:
        raise ValueError("The number of weeks must be a whole number, 1 or more.")
    weeks = int(weeks)
    start = date.fromisoformat(first_due)
    balance = round_money(balance)
    exact = balance / weeks
    each = float(math.ceil(round(exact, 6)))
    last = round_money(balance - each * (weeks - 1))
    whole = last > 0
    if not whole:
        each = round_money(exact)
        last = round_money(balance - each * (weeks - 1))
    table = [{"n": n + 1, "due": (start + timedelta(days=7 * n)).isoformat(), "amount": last if n == weeks - 1 else each}
             for n in range(weeks)]
    steps = [f"Each week: {cedis(balance)} ÷ {weeks} = {cedis(exact)}"]
    if whole and each != round_money(exact):
        steps.append(f"Rounded up to whole cedis so it's easy to pay: {cedis(each)}")
    if last != each:
        steps.append(f"The last week is {cedis(last)} so the plan adds up to exactly {cedis(balance)}")
    steps.append(f"Due every 7 days from {table[0]['due']} to {table[-1]['due']}")
    return Result(answer=each, label="Each weekly payment", steps=steps,
                  stats={"Balance": balance, "Weeks": weeks, "Last payment": last}, table=table)


def credit_cost(amount: float, days: int, yearly_rate: float) -> Result:
    """Simple interest on money you are owed: I = P × r × t, with t = days ÷ 365.

    yearly_rate is what your money could earn (or what a loan costs you) per year, as a decimal.
    """
    if amount <= 0:
        raise ValueError("The amount must be more than 0.")
    if days <= 0:
        raise ValueError("The number of days must be more than 0.")
    if yearly_rate <= 0:
        raise ValueError("The yearly rate must be more than 0.")
    cost = amount * yearly_rate * days / 365
    per_day = amount * yearly_rate / 365
    share = cost / amount
    steps = [
        f"Cost of waiting: I = P × r × t = {cedis(amount)} × {pct(yearly_rate)} × {days} ÷ 365 = {cedis(cost)}",
        f"That is {cedis(per_day)} for every day you wait",
        f"So waiting {days} days quietly takes {pct(share, 2)} off the sale. Add {cedis(cost)} to the price to cover it",
    ]
    return Result(answer=round_money(cost), label=f"Cost of waiting {days} days", steps=steps,
                  stats={"Per day": round_money(per_day), "Share of the sale (%)": round(share * 100, 2)})


def supplier_discount(price: float, discount_rate: float, discount_days: int, credit_days: int,
                      yearly_rate: float) -> Result:
    """Your supplier offers a discount for paying early. Is it worth it?

    Paying early saves price × d, but your money leaves (credit_days − discount_days) earlier.
    The discount works like an interest rate of  d ÷ (1 − d) × 365 ÷ (credit_days − discount_days)
    a year. Take it when that beats what your money earns (yearly_rate).
    """
    if price <= 0:
        raise ValueError("The supplier's price must be more than 0.")
    if not 0 < discount_rate < 1:
        raise ValueError("The discount must be between 0% and 100%.")
    if discount_days < 0 or credit_days <= discount_days:
        raise ValueError("The full-price deadline must be later than the discount deadline.")
    if yearly_rate < 0:
        raise ValueError("The yearly rate can't be negative.")
    gap = credit_days - discount_days
    pay_now = price * (1 - discount_rate)
    saving = price * discount_rate
    lost = pay_now * yearly_rate * gap / 365
    gain = saving - lost
    implied = discount_rate / (1 - discount_rate) * 365 / gap
    take = gain > 0
    steps = [
        f"Pay early: {cedis(price)} − {pct(discount_rate)} = {cedis(pay_now)}, saving {cedis(saving)}",
        f"But the money leaves {gap} days sooner. It could have earned {cedis(pay_now)} × {pct(yearly_rate)} × {gap} ÷ 365 = {cedis(lost)}",
        f"Gain from paying early: {cedis(saving)} − {cedis(lost)} = {cedis(gain)}",
        f"The discount is worth {pct(implied)} a year, against {pct(yearly_rate)} for your money, so "
        + ("take the discount." if take else "pay later at full price."),
    ]
    return Result(answer=round_money(gain), label="Take the discount" if take else "Pay later", steps=steps,
                  stats={"Discount as a yearly rate (%)": round(implied * 100, 1), "Saving": round_money(saving),
                         "What the money could earn": round_money(lost)})
