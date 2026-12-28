"""Security rules for the files themselves. They run on every change, so a slip is caught before it goes live."""
import json, re, subprocess
from pathlib import Path
import pytest

ROOT = Path(__file__).resolve().parents[1]
PAGES = ["index.html", "app/index.html", "privacy/index.html", "terms/index.html"]
FILES = [f for f in subprocess.run(["git", "ls-files", "-co", "--exclude-standard"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.splitlines() if (ROOT / f).is_file()]
SECRETS = {
    "a Supabase secret key": r"sb_secret_[A-Za-z0-9_-]{8,}",
    "a signed key or sign-in token": r"eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}",
    "a GitHub token": r"(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})",
    "a Vercel, Google, AWS or Slack key": r"(?:vcp_[A-Za-z0-9]{20,}|AIza[A-Za-z0-9_-]{35}|AKIA[0-9A-Z]{16}|xox[abpr]-[A-Za-z0-9-]{10,})",
    "a private key": r"-----BEGIN [A-Z ]*PRIVATE KEY-----",
    "a database address with its password": r"postgres(?:ql)?://[^\s:/]+:[^\s@]+@",
}


def test_no_secrets_in_the_files():
    found = [f"{what} in {f}" for f in FILES for what, p in SECRETS.items() if re.search(p, (ROOT / f).read_bytes().decode("utf-8", "ignore"))]
    assert found == []


def policy(page):
    html = (ROOT / page).read_text()
    tag = re.search(r'<meta http-equiv="Content-Security-Policy" content="([^"]+)">', html)
    assert tag, f"{page} has no content security policy"
    assert not re.search(r"<(?:script|link|style|body)\b", html[: tag.start()]), "the policy must come before anything it should cover"
    return html, {part.split()[0]: part.split()[1:] for part in tag[1].split(";") if part.strip()}


@pytest.mark.parametrize("page", PAGES)
def test_only_our_own_code_can_run(page):
    html, rules = policy(page)
    assert rules["script-src"] == ["'self'"]
    assert rules["base-uri"] == rules["form-action"] == ["'none'"]
    assert "'none'" in rules.get("object-src", rules["default-src"])
    for name, places in rules.items():
        assert not {"*", "http:", "https:", "'unsafe-eval'"} & set(places), f"{name} is wide open"
    assert not re.search(r"<script(?![^>]*\bsrc=)", html), "code written inside the page would be blocked"
    assert not re.search(r"<[a-z][^>]*\son[a-z]+=", html), "so would code in an attribute"
    assert not re.search(r"<script[^>]*src=[\"'](?:https?:)?//", html), "code from another website"


def test_no_code_made_from_text():
    for f in FILES:
        if f.startswith(("app/", "assets/", "website/src/")) and f.endswith(".js"):
            assert not re.search(r"\beval\(|\bnew Function\(|document\.write\(|\bset(?:Timeout|Interval)\(\s*[\"'`]", (ROOT / f).read_text()), f


def test_the_app_talks_only_to_known_places():
    _, rules = policy("app/index.html")
    assert set(rules["connect-src"]) == {"'self'", "https://mtabeqfjlztdclyljccy.supabase.co", "https://commons.wikimedia.org", "https://upload.wikimedia.org", "https://api.openverse.org"}


def test_vercel_sends_the_protective_headers():
    rule = json.loads((ROOT / "vercel.json").read_text())["headers"][0]
    sent = {h["key"]: h["value"] for h in rule["headers"]}
    assert rule["source"] == "/(.*)"
    assert "frame-ancestors 'none'" in sent["Content-Security-Policy"] and sent["X-Frame-Options"] == "DENY"
    assert sent["X-Content-Type-Options"] == "nosniff" and sent["Referrer-Policy"] == "no-referrer"
    assert "geolocation=()" in sent["Permissions-Policy"]


def test_outside_steps_are_pinned():
    """A tag like v4 can be moved to different code. The long number can't."""
    for f in (ROOT / ".github/workflows").glob("*.yml"):
        for step in re.findall(r"uses:\s*(\S+)", f.read_text()):
            assert re.fullmatch(r"[\w./-]+@[0-9a-f]{40}", step), f"{step} in {f.name}"
