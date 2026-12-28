# 1. Run the Python maths in the browser with Pyodide

- **Status:** Changed. The Python is still the tested source of truth, but the app runs the JavaScript copies and doesn't load Pyodide
- **Date:** 22 December 2026

## Context

The maths is written in Python, because Python reads like the maths in our courses and is what we are learning. An app normally needs a server to run Python, but free servers go to sleep and can take 30 seconds or more to wake, and paid hosting breaks our "everything free" rule.

## Decision

Run the Python inside the visitor's browser with [Pyodide](https://pyodide.org), and host the site as static files on GitHub Pages.

## Consequences

- Hosting costs nothing and never sleeps.
- The same Python files run under `pytest` on a laptop and in the browser, so the tests check exactly the code visitors use.
- The first visit downloads Pyodide (a few megabytes), so the page shows real loading progress.
- Only pure-Python code and packages Pyodide supports (such as NumPy) can be used.
- Akontaa must work offline, so a service worker caches Pyodide and the `akonta` files after the first visit (see [decision 5](0005-offline-first.md)).
- Pyodide is a large first download on slow data. If testing with shop owners shows that is too slow, the hot paths (the debt book itself) stay in plain JavaScript and only the heavier maths loads Pyodide on demand.
- Update, 22 Dec: the price check and plan maths run on every keystroke, so they also exist as a JavaScript copy in `app/js/`. A parity test runs both on the same inputs, so the Python stays the source of truth.
- If we ever need saved data or accounts, we add a small server then, without rewriting the maths.

- Update, 28 Dec: every engine the app needs now has a JavaScript copy checked by the parity tests, so phones never download Pyodide.

## Options considered

| Option | Why not |
| --- | --- |
| FastAPI on a free server | Sleeps when idle, so visitors wait; another thing to keep running |
| Rewrite the maths in JavaScript | Loses the Python learning goal; two copies of every formula |
