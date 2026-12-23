"""The phone runs app/js/engines.js; this proves every engine gives the same answer, figures,
table and working steps as the tested Python, including the same error messages."""
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from akonta.finance.credit import weekly_plan, credit_cost, supplier_discount
from akonta.routes.logic import credit_rule, best_route, give_change
from akonta.solvers.analysis import break_even_sales, will_it_clear
from akonta.stock.optimise import best_price, budget_split, reorder_plan
from akonta.forecast.patterns import sales_forecast, payer_groups, bought_together

ROOT = Path(__file__).resolve().parent.parent
MIN = {"Madina|Shop": 10, "Adenta|Shop": 15, "Legon|Shop": 20, "Adenta|Madina": 8, "Legon|Madina": 12, "Adenta|Legon": 25,
       "Dome|Shop": 30, "Dome|Madina": 22, "Adenta|Dome": 28, "Dome|Legon": 14}

PY = {
    "weeklyPlan": lambda a: weekly_plan(a["balance"], a["weeks"], a["firstDue"]),
    "creditCost": lambda a: credit_cost(a["amount"], a["days"], a["yearlyRate"]),
    "supplierDiscount": lambda a: supplier_discount(a["price"], a["discountRate"], a["discountDays"], a["creditDays"], a["yearlyRate"]),
    "creditRule": lambda a: credit_rule(a["owed"], a["daysLate"], a["timesLate"], a["limit"], a["lateDays"]),
    "bestRoute": lambda a: best_route(a["areas"], a["minutes"]),
    "giveChange": lambda a: give_change(a["price"], a["paid"]),
    "breakEvenSales": lambda a: break_even_sales(a["fixedCosts"], a["avgPrice"], a["avgCost"], a["creditShare"], a["avgMonths"], a["yearlyRate"]),
    "willItClear": lambda a: will_it_clear(a["balance"], a["payments"]),
    "bestPrice": lambda a: best_price(a["cost"], a["price1"], a["qty1"], a["price2"], a["qty2"]),
    "budgetSplit": lambda a: budget_split(a["budget"], a["items"]),
    "reorderPlan": lambda a: reorder_plan(a["weeklyUnits"], a["unitCost"], a["tripCost"], a["yearlyRate"], a["leadDays"]),
    "salesForecast": lambda a: sales_forecast(a["weekly"]),
    "payerGroups": lambda a: payer_groups(a["people"]),
    "boughtTogether": lambda a: bought_together(a["baskets"]),
}

CASES = [
    ("weeklyPlan", {"balance": 900, "weeks": 4, "firstDue": "2027-01-01"}),
    ("weeklyPlan", {"balance": 1000, "weeks": 3, "firstDue": "2026-12-30"}),
    ("weeklyPlan", {"balance": 2.5, "weeks": 4, "firstDue": "2027-02-26"}),
    ("weeklyPlan", {"balance": 1234.56, "weeks": 7, "firstDue": "2027-03-01"}),
    ("weeklyPlan", {"balance": 0, "weeks": 3, "firstDue": "2027-03-01"}),
    ("creditCost", {"amount": 1500, "days": 60, "yearlyRate": 0.12}),
    ("creditCost", {"amount": 249.99, "days": 14, "yearlyRate": 0.3}),
    ("creditCost", {"amount": 100, "days": 0, "yearlyRate": 0.3}),
    ("supplierDiscount", {"price": 5000, "discountRate": 0.02, "discountDays": 10, "creditDays": 30, "yearlyRate": 0.12}),
    ("supplierDiscount", {"price": 800, "discountRate": 0.005, "discountDays": 0, "creditDays": 60, "yearlyRate": 0.25}),
    ("supplierDiscount", {"price": 800, "discountRate": 0.05, "discountDays": 30, "creditDays": 30, "yearlyRate": 0.25}),
    ("creditRule", {"owed": 1200, "daysLate": 20, "timesLate": 0, "limit": 1000, "lateDays": 14}),
    ("creditRule", {"owed": 300, "daysLate": 20, "timesLate": 1, "limit": 1000, "lateDays": 14}),
    ("creditRule", {"owed": 300, "daysLate": 2, "timesLate": 0, "limit": 1000, "lateDays": 14}),
    ("creditRule", {"owed": 0, "daysLate": 0, "timesLate": 4, "limit": 500, "lateDays": 7}),
    ("bestRoute", {"areas": ["Madina", "Adenta", "Legon"], "minutes": MIN}),
    ("bestRoute", {"areas": ["Dome", "Legon", "Madina", "Adenta", "Madina"], "minutes": MIN}),
    ("bestRoute", {"areas": ["Legon"], "minutes": MIN}),
    ("bestRoute", {"areas": ["Legon", "Osu"], "minutes": MIN}),
    ("giveChange", {"price": 37.5, "paid": 100}),
    ("giveChange", {"price": 1.23, "paid": 500}),
    ("giveChange", {"price": 20, "paid": 20}),
    ("giveChange", {"price": 20, "paid": 10}),
    ("breakEvenSales", {"fixedCosts": 2000, "avgPrice": 300, "avgCost": 240, "creditShare": 0.6, "avgMonths": 4, "yearlyRate": 0.12}),
    ("breakEvenSales", {"fixedCosts": 55.5, "avgPrice": 300, "avgCost": 240, "creditShare": 0.6, "avgMonths": 4, "yearlyRate": 0.12}),
    ("breakEvenSales", {"fixedCosts": 900, "avgPrice": 100, "avgCost": 99, "creditShare": 1, "avgMonths": 6, "yearlyRate": 0.3}),
    ("willItClear", {"balance": 900, "payments": [300, 200, 150]}),
    ("willItClear", {"balance": 900, "payments": [300, 300]}),
    ("willItClear", {"balance": 500, "payments": [300, 280, 250]}),
    ("willItClear", {"balance": 500, "payments": [120, 100, 90, 85, 80, 78]}),
    ("willItClear", {"balance": 500, "payments": [300]}),
    ("bestPrice", {"cost": 80, "price1": 100, "qty1": 30, "price2": 120, "qty2": 20}),
    ("bestPrice", {"cost": 1300, "price1": 1700, "qty1": 3, "price2": 1500, "qty2": 5}),
    ("bestPrice", {"cost": 10, "price1": 12, "qty1": 50, "price2": 15, "qty2": 44}),
    ("bestPrice", {"cost": 80, "price1": 100, "qty1": 30, "price2": 120, "qty2": 30}),
    ("budgetSplit", {"budget": 1000, "items": [{"name": "Rice", "cost": 50, "price": 60, "most": 10}, {"name": "Oil", "cost": 30, "price": 40, "most": 20}]}),
    ("budgetSplit", {"budget": 2500, "items": [{"name": "Case", "cost": 15, "price": 35, "most": 40}, {"name": "Charger", "cost": 45, "price": 70, "most": 20},
                                               {"name": "Old stock", "cost": 30, "price": 25, "most": 5}, {"name": "Earbuds", "cost": 180, "price": 240, "most": 10}]}),
    ("budgetSplit", {"budget": 100, "items": [{"name": "", "cost": 5, "price": 6, "most": 1}]}),
    ("reorderPlan", {"weeklyUnits": 10, "unitCost": 50, "tripCost": 40, "yearlyRate": 0.12, "leadDays": 3}),
    ("reorderPlan", {"weeklyUnits": 2.5, "unitCost": 1450, "tripCost": 60, "yearlyRate": 0.3, "leadDays": 7}),
    ("salesForecast", {"weekly": [500, 700, 650, 900, 800, 1000]}),
    ("salesForecast", {"weekly": [0, 1500, 0, 2500, 240, 1700, 0, 0]}),
    ("salesForecast", {"weekly": [900, 800, 500]}),
    ("payerGroups", {"people": [{"name": "A", "on_time": 1, "days_late": 0}, {"name": "B", "on_time": 0.5, "days_late": 9},
                                {"name": "C", "on_time": 0, "days_late": 40}, {"name": "D", "on_time": 1, "days_late": 2}]}),
    ("payerGroups", {"people": [{"name": "Kwame", "on_time": 0.5, "days_late": 9}, {"name": "Efua", "on_time": 1, "days_late": 0},
                                {"name": "Yaw", "on_time": 0, "days_late": 85}, {"name": "Ama", "on_time": 0.25, "days_late": 30}, {"name": "Kofi", "on_time": 0.8, "days_late": 3}]}),
    ("payerGroups", {"people": [{"name": "A", "on_time": 1, "days_late": 0}]}),
    ("boughtTogether", {"baskets": {"k": ["Tecno", "Case", "Charger"], "a": ["Samsung", "case ", "Charger"], "y": ["Earbuds"]}}),
    ("boughtTogether", {"baskets": {"1": ["Rice", "Oil", "Sugar"], "2": ["rice", "oil"], "3": ["Sugar", "Milk", "Rice"], "4": ["Milk", "Sugar"]}}),
    ("boughtTogether", {"baskets": {"1": ["Rice"], "2": ["Oil", "Oil"]}}),
]


def close(a, b):
    if isinstance(a, dict) and isinstance(b, dict):
        return a.keys() == b.keys() and all(close(a[k], b[k]) for k in a)
    if isinstance(a, list) and isinstance(b, list):
        return len(a) == len(b) and all(close(x, y) for x, y in zip(a, b))
    if isinstance(a, bool) or isinstance(b, bool):
        return a == b
    if isinstance(a, (int, float)) and isinstance(b, (int, float)):
        return abs(a - b) < 0.005
    return a == b


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed for the parity check")
def test_every_engine_matches_python():
    out = subprocess.run(["node", str(ROOT / "tests/js/engines.mjs")], input=json.dumps(CASES),
                         capture_output=True, text=True, check=True).stdout
    for (fn, args), js in zip(CASES, json.loads(out)):
        try:
            py = PY[fn](args).to_dict()
        except ValueError as e:
            assert js == {"error": str(e)}, (fn, args)
            continue
        assert "error" not in js, (fn, args, js)
        for key in ("answer", "label", "unit", "stats", "table", "steps"):
            assert close(js[key], py[key]), (fn, args, key, js[key], py[key])
