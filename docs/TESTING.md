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

- **Security:** `tests/test_security.py` (no keys in the files, page rules, pinned build steps), `tests/database/test_break_in.py` (one shop trying to reach another's records) and the "code planted in every…" checks in `tests/e2e/shop.mjs`. `.github/workflows/security.yml` scans the code daily.
- **Bad input:** negative amounts, zero years and blanks raise a clear `ValueError`, never a crash.
- **Steps:** every `Result` has at least one working step.
- **Edge cases:** the last repayment row ends at a balance of exactly 0.00; weekly plans land exactly 7 days apart, across the new year too.
- **Phone copies:** the JavaScript versions of the maths give the same answers, figures and steps as the Python (`test_parity.py`, `test_engines_parity.py`).
- **Ledger:** balances, lateness, home figures and money recovered on a hand-worked shop (`tests/js/ledger.test.mjs`).
- **Real use:** `node tests/e2e/shop.mjs` uses the app on a phone-sized screen and tries to break it: double taps, odd amounts, a full phone, damaged records, no data, slow data and new versions. It needs Playwright, takes about a minute and isn't part of `pytest`, so run it before each release.
- **Screens:** every screen is opened on a phone and a laptop size and checked for page errors before each release.

163 tests and 92 real-use checks pass as of 29 December 2026.

## The database: trying to break in

`pytest tests/database` starts a throwaway PostgreSQL with the real tables and rules from `supabase/migrations/`, then acts as one shop trying to read, change, delete or plant records in another, and as somebody who isn't signed in. It also checks syncing: nothing lost, doubled or half saved, and two phones selling offline both come off the stock. It needs PostgreSQL installed, takes about 2 seconds, and is skipped without it on a laptop but never on GitHub. **Sign-ups stay closed until every one passes, on the practice copy and on the real project.**

## Syncing

- `node tests/e2e/move.mjs` moves a book from before accounts into a new account and compares every record, with the internet going off half way too. It needs Playwright; run it before each release.

- `pytest tests/database/test_two_phones.py` runs the app's own syncing code as two phones against the real tables and rules: no internet, lost replies, both phones selling the last one, an older copy of the database put back, undo, restored backups and changing shops.
- `node tests/js/rush.test.mjs` runs the syncing code as 2,000 phones on a pretend clock: an ordinary five minutes, a whole country's internet coming back, and a database that is overloaded and recovers. It is part of `pytest` and takes about 8 seconds. On 27 December the internet coming back meant 272 requests in the busiest second; without spreading out it was 6,023.
- `tests/database/test_fair_share.py` checks the limits: a shop that asks too much waits, a full shop keeps its book, and the others notice nothing.
- `tests/preview/online.js` is a pretend online database for looking at the screens. Copy `app/` somewhere, put this file over `js/online.js`, and open it.
