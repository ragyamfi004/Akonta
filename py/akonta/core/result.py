"""The one shape every maths function returns, so any screen can show any answer."""
from dataclasses import dataclass, field, asdict


@dataclass
class Result:
    answer: float                 # the headline number
    label: str                    # e.g. "Amount after 3 years"
    unit: str = "GHS"             # "GHS", "", "km", ...
    steps: list[str] = field(default_factory=list)        # numbered working, plain text
    stats: dict[str, float] = field(default_factory=dict)  # small figures under the answer
    table: list[dict] | None = None                       # e.g. a repayment schedule

    def to_dict(self) -> dict:
        """Plain dictionary, so the browser can turn it into a JavaScript object."""
        return asdict(self)
