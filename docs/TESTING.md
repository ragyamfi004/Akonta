# Testing

**Rule: every formula is checked against an answer worked out by hand from coursework.** If a test fails, the code is wrong until proven otherwise, never the hand answer.

## Running the tests

```bash
source .venv/bin/activate
pytest            # everything
pytest tests/test_finance_interest.py   # one file
```

GitHub Actions runs the same command on every push. The site only deploys when every test passes.

## Writing a test

```python
from pytest import approx
from akonta.finance.plans import instalment_plan

def test_phone_on_four_monthly_payments():
    # Hand-worked: GH₵1,700 phone, GH₵400 deposit, 4 equal monthly payments, no interest
    r = instalment_plan(price=1_700, deposit=400, count=4, every="month")
    assert r.answer == approx(325.00, abs=0.005)
    assert sum(row["amount"] for row in r.table) == approx(1_300.00, abs=0.005)
```

Every test says in a comment where its hand answer came from.

## Tolerances

| Kind of answer | Tolerance |
| --- | --- |
| Money | to the cent (`abs=0.005`) |
| Rates and other decimals | 3 decimal places unless the source gives more |
| Counts and indices (N, number of payments) | exact |

## What else gets tested

- **Bad input:** negative amounts, zero years and blanks raise a clear `ValueError`, never a crash.
- **Steps:** every `Result` has at least one working step.
- **Edge cases:** the last repayment row ends at a balance of exactly 0.00; weekly plans land exactly 7 days apart, across the new year too.
- **Phone copies:** the JavaScript versions of the maths give the same answers, figures and steps as the Python (`test_parity.py`, `test_engines_parity.py`).
- **Ledger:** balances, lateness, home figures and money recovered on a hand-worked shop (`tests/js/ledger.test.mjs`).
- **Screens:** every screen is opened on a phone and a laptop size and checked for page errors before each release.

50 tests pass as of 23 December 2026.
