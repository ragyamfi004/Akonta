"""Money helpers. Round only at the end, half-up to the pesewa, like a bank."""
from decimal import Decimal, ROUND_HALF_UP


def round_money(amount: float) -> float:
    """Round to 2 decimal places, halves going up (2.345 -> 2.35)."""
    return float(Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def cedis(amount: float) -> str:
    """Format as Ghana cedis: GH₵6,200.00, and a loss as −GH₵30.00"""
    r = round_money(amount)
    return f"{'−' if r < 0 else ''}GH₵{abs(r):,.2f}"


def round_to(x: float, places: int = 0) -> float:
    """Round half up to `places` decimals, the same way the phone does."""
    return float(Decimal(str(x)).quantize(Decimal(1).scaleb(-places), rounding=ROUND_HALF_UP))


def fmt(x: float, places: int = 0) -> str:
    """A plain number with thousands commas: 1,234 or 1,234.5 (rounded half up first)."""
    return f"{round_to(x, places):,.{places}f}"


def pct(rate: float, places: int = 1) -> str:
    """A decimal rate as a percentage: 0.125 -> 12.5%"""
    return fmt(rate * 100, places) + "%"
