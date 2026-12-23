"""The phone runs app/js/maths.js; this test proves it gives the same answers as the tested Python."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from akonta.finance.plans import instalment_plan
from akonta.stock.pricing import lowest_safe_price, profit_check

ROOT = Path(__file__).resolve().parent.parent

CASES = [
    ("instalmentPlan", {"price": 1700, "deposit": 400, "count": 4, "firstDue": "2027-01-22"}),
    ("instalmentPlan", {"price": 100, "deposit": 0, "count": 3, "firstDue": "2027-01-31"}),
    ("instalmentPlan", {"price": 2499.99, "deposit": 250.5, "count": 7, "firstDue": "2027-11-30"}),
    ("lowestSafePrice", {"cost": 1450, "targetMargin": 0.15, "deposit": 400, "count": 4, "yearlyRate": 0.12}),
    ("lowestSafePrice", {"cost": 40, "targetMargin": 0.2, "deposit": 0, "count": 0, "yearlyRate": 0.12}),
    ("lowestSafePrice", {"cost": 320, "targetMargin": 0.25, "deposit": 50, "count": 6, "yearlyRate": 0.3}),
    ("profitCheck", {"cost": 1450, "price": 1600, "deposit": 400, "count": 4, "yearlyRate": 0.12}),
    ("profitCheck", {"cost": 75, "price": 90, "deposit": 0, "count": 2, "yearlyRate": 0.24}),
    ("instalmentPlan", {"price": 900, "deposit": 100, "count": 6, "firstDue": "2027-12-28", "every": "week"}),
    ("instalmentPlan", {"price": 250, "deposit": 0, "count": 3, "firstDue": "2028-02-22", "every": "week"}),
    ("lowestSafePrice", {"cost": 1450, "targetMargin": 0.15, "deposit": 400, "count": 8, "yearlyRate": 0.12, "every": "week"}),
    ("profitCheck", {"cost": 1450, "price": 1600, "deposit": 400, "count": 8, "yearlyRate": 0.12, "every": "week"}),
]


def python_result(fn, a):
    if fn == "instalmentPlan":
        return instalment_plan(a["price"], a["deposit"], a["count"], a["firstDue"], a.get("every", "month"))
    if fn == "lowestSafePrice":
        return lowest_safe_price(a["cost"], a["targetMargin"], a["deposit"], a["count"], a["yearlyRate"], a.get("every", "month"))
    return profit_check(a["cost"], a["price"], a["deposit"], a["count"], a["yearlyRate"], a.get("every", "month"))


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed for the parity check")
def test_js_maths_matches_python():
    out = subprocess.run(["node", str(ROOT / "tests/js/parity.mjs")], input=json.dumps(CASES),
                         capture_output=True, text=True, check=True).stdout
    for (fn, args), js in zip(CASES, json.loads(out)):
        py = python_result(fn, args)
        assert js["answer"] == pytest.approx(py.answer, abs=0.005), (fn, args)
        for key, value in py.stats.items():
            assert js["stats"][key] == pytest.approx(value, abs=0.005), (fn, key)
        if py.table:
            assert [(r["due"], r["amount"]) for r in js["table"]] == [(r["due"], r["amount"]) for r in py.table]
        assert js["steps"] == py.steps, (fn, args)
