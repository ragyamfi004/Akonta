"""Price check for credit sales. MATH 355 (optimisation) and MATH 363 (time value of money).

Selling on credit has a hidden cost: the money is tied up while you wait for it.
With equal monthly payments over n months, each cedi financed is outstanding for
(n + 1) / 2 months on average, so

    cost of waiting = amount financed × monthly rate × (n + 1) / 2
"""
import math

from akonta.core import Result, round_money, cedis


def _check(cost: float, deposit: float, count: int, yearly_rate: float) -> None:
    if cost <= 0:
        raise ValueError("What you paid must be more than 0.")
    if deposit < 0:
        raise ValueError("The deposit can't be negative.")
    if count < 0 or int(count) != count:
        raise ValueError("The number of payments must be a whole number.")
    if yearly_rate < 0:
        raise ValueError("The yearly rate can't be negative.")


def period_rate(yearly_rate: float, every: str = "month") -> float:
    """The rate for one payment period: a twelfth of the year, or 7 days of 365."""
    if every not in ("month", "week"):
        raise ValueError("Payments are either monthly or weekly.")
    return yearly_rate / 12 if every == "month" else yearly_rate * 7 / 365


def _rate_text(yearly_rate: float, every: str) -> str:
    return f"{yearly_rate:.0%} ÷ 12" if every == "month" else f"{yearly_rate:.0%} × 7 ÷ 365"


def waiting_cost(price: float, deposit: float, count: int, yearly_rate: float, every: str = "month") -> float:
    """What the money tied up in an instalment plan costs you, in cedis."""
    financed = max(price - deposit, 0.0)
    average_periods = (count + 1) / 2 if count > 0 else 0.0
    return financed * period_rate(yearly_rate, every) * average_periods


def clean_step(amount: float) -> int:
    """The step a shop would round a price to: 1, 5, 10 or 50 cedis."""
    if amount < 100:
        return 1
    if amount < 500:
        return 5
    if amount < 1000:
        return 10
    return 50


def lowest_safe_price(cost: float, target_margin: float, deposit: float, count: int,
                      yearly_rate: float = 0.12, every: str = "month") -> Result:
    """The lowest clean price that still earns the target margin after waiting to be paid.

    target_margin and yearly_rate are decimals: 15% is 0.15.
    """
    _check(cost, deposit, count, yearly_rate)
    if target_margin < 0:
        raise ValueError("The profit target can't be negative.")
    base = cost * (1 + target_margin)
    wait = waiting_cost(base, deposit, count, yearly_rate, every)
    raw = base + wait
    step = clean_step(raw)
    price = math.ceil(round(raw, 6) / step) * step
    steps = [
        f"What you paid: {cedis(cost)}",
        f"Your {target_margin:.0%} profit target: + {cedis(cost * target_margin)}",
        f"Waiting {count} {every}{'s' if count != 1 else ''} for it: ({cedis(base)} − {cedis(deposit)}) × {_rate_text(yearly_rate, every)} × {(count + 1) / 2:g} = + {cedis(wait)}",
        f"Rounded up to the next GH₵{step}: {cedis(raw)} → {cedis(price)}",
    ]
    return Result(
        answer=float(price),
        label="Lowest safe price",
        steps=steps,
        stats={"Profit target": round_money(cost * target_margin), "Cost of waiting": round_money(wait), "Before rounding": round_money(raw)},
    )


def profit_check(cost: float, price: float, deposit: float, count: int, yearly_rate: float = 0.12, every: str = "month") -> Result:
    """Real profit on a credit sale once the cost of waiting is taken off."""
    _check(cost, deposit, count, yearly_rate)
    if price <= 0:
        raise ValueError("The price must be more than 0.")
    wait = waiting_cost(price, deposit, count, yearly_rate, every)
    profit = price - cost - wait
    steps = [
        f"Price − what you paid = {cedis(price)} − {cedis(cost)} = {cedis(price - cost)}",
        f"Cost of waiting: ({cedis(price)} − {cedis(deposit)}) × {_rate_text(yearly_rate, every)} × {(count + 1) / 2:g} = {cedis(wait)}",
        f"Real profit: {cedis(price - cost)} − {cedis(wait)} = {cedis(profit)}, which is {profit / cost:.1%} of what you paid",
    ]
    return Result(
        answer=round_money(profit),
        label="Real profit",
        steps=steps,
        stats={"Margin (%)": round(profit / cost * 100, 2), "Cost of waiting": round_money(wait)},
    )
