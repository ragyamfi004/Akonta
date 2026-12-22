"""Money helpers. Round only at the end, half-up to the pesewa, like a bank."""
from decimal import Decimal, ROUND_HALF_UP


def round_money(amount: float) -> float:
    """Round to 2 decimal places, halves going up (2.345 -> 2.35)."""
    return float(Decimal(str(amount)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def cedis(amount: float) -> str:
    """Format as Ghana cedis: GH₵6,200.00"""
    return f"GH₵{round_money(amount):,.2f}"
