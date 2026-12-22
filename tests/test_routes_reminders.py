import itertools
import json
import shutil
import subprocess
from pathlib import Path

import pytest

from akonta.routes.reminders import suggest_tone


def test_good_customer_gets_friendly_even_when_late():
    # Kwame: 9 days late, 3 payments on time, none late
    assert suggest_tone(days_late=9, times_late=0, times_on_time=3) == "friendly"


def test_new_customer_late_a_week_gets_firm():
    assert suggest_tone(days_late=8, times_late=0, times_on_time=0) == "firm"


def test_repeat_late_payer_two_weeks_gets_final():
    assert suggest_tone(days_late=14, times_late=2, times_on_time=1) == "final"


def test_a_month_late_is_always_final():
    assert suggest_tone(days_late=30, times_late=0, times_on_time=5) == "final"


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed")
def test_js_rule_matches_python_on_every_case():
    cases = list(itertools.product([0, 1, 7, 8, 13, 14, 29, 30, 60], [0, 1, 2, 3], [0, 1, 2, 3]))
    script = ("import {suggestTone} from './app/js/rules.js';"
              "let s='';process.stdin.on('data',d=>s+=d);process.stdin.on('end',()=>"
              "console.log(JSON.stringify(JSON.parse(s).map(c=>suggestTone(...c)))));")
    root = Path(__file__).resolve().parent.parent
    out = subprocess.run(["node", "--input-type=module", "-e", script], cwd=root, input=json.dumps(cases),
                         capture_output=True, text=True, check=True).stdout
    assert json.loads(out) == [suggest_tone(*c) for c in cases]
