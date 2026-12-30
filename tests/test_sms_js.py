"""Texting a sign-in code: only for our own sign-in service, only to Ghana (tests/js/sms.test.mjs)."""
import shutil, subprocess
from pathlib import Path
import pytest


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed")
def test_only_our_own_codes_are_texted():
    run = subprocess.run(["node", "tests/js/sms.test.mjs"], cwd=Path(__file__).resolve().parents[1], capture_output=True, text=True, timeout=60)
    assert run.returncode == 0, run.stdout + run.stderr
