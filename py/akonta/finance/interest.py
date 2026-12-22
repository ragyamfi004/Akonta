"""Interest that grows money over time. MATH 363, sections 1.3 to 1.5."""
from akonta.core import Result, round_money, cedis


def _check_positive(**values: float) -> None:
    """Stop with a clear message if any input is zero, negative or missing."""
    for name, value in values.items():
        if value is None or value <= 0:
            readable = name.replace("_", " ")
            raise ValueError(f"The {readable} must be more than 0.")


def simple_interest(principal: float, annual_rate: float, years: float) -> Result:
    """Simple interest: interest is earned only on the starting amount.

    I = P × r × t  and  A = P + I = P(1 + rt)

    annual_rate is a decimal: 8% is 0.08.
    """
    _check_positive(principal=principal, annual_rate=annual_rate, years=years)

    interest = principal * annual_rate * years
    amount = principal + interest

    steps = [
        f"Interest: I = P × r × t = {principal:,.2f} × {annual_rate:g} × {years:g} = {cedis(interest)}",
        f"Amount: A = P + I = {principal:,.2f} + {interest:,.2f} = {cedis(amount)}",
    ]
    return Result(
        answer=round_money(amount),
        label=f"Amount after {years:g} year{'s' if years != 1 else ''}",
        steps=steps,
        stats={
            "Starting amount": round_money(principal),
            "Interest earned": round_money(interest),
            "Yearly rate (%)": round(annual_rate * 100, 4),
        },
    )
