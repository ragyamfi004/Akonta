"""2,000 phones coming back at once are spread out (tests/js/rush.test.mjs)."""
import shutil, subprocess
from pathlib import Path
import pytest


@pytest.mark.skipif(shutil.which("node") is None, reason="Node.js is needed")
def test_phones_do_not_stampede():
    run = subprocess.run(["node", "tests/js/rush.test.mjs"], cwd=Path(__file__).resolve().parents[1], capture_output=True, text=True, timeout=300)
    assert run.returncode == 0, run.stdout + run.stderr
