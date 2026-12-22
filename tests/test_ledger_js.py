"""Runs the phone's ledger checks (tests/js/ledger.test.mjs): balances, lateness and home figures."""
import shutil
import subprocess
from pathlib import Path

import pytest


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed")
def test_ledger_js():
    root = Path(__file__).resolve().parent.parent
    run = subprocess.run(["node", "tests/js/ledger.test.mjs"], cwd=root, capture_output=True, text=True)
    assert run.returncode == 0, run.stderr
