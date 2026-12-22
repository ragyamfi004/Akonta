# Changelog

All notable changes to Akonta. Newest first.

## [Unreleased]

### Added (22 Dec, evening)
- **The Akonta app** at `/app/`, in the approved A + B look, with day and night modes:
  - Home: total owed with its 8-week trend, late, due this week, "Chase today" cards, and "For you" tiles.
  - Customers, and each customer's payment story, with "Record payment".
  - New sale with a live price check ("You'd make GH₵120 (8%)… try GH₵1,700"), "Why?" working, and the instalment plan.
  - WhatsApp reminders in friendly, firm, final or Twi tone, with a suggested tone.
  - Settings, backup to a file and restore, a sample shop, and delete everything.
  - Works offline and can be installed on the home screen.
- Maths: `finance.plans.instalment_plan`, `stock.pricing.lowest_safe_price` and `profit_check`, `routes.reminders.suggest_tone`, each with hand-worked tests.
- Parity tests that keep the phone's JavaScript maths identical to the Python, and ledger tests for balances and lateness.

### Changed
- Nkabom Labs (five separate maths tools) became **Akonta**, one offline app for small businesses that sell on credit. Each maths course is now an engine inside it (22 Dec 2026).

### Added
- Product doc, system design with data model, and decision records for one product, offline-first storage and a free launch.
- Maths engine packages: `finance`, `solvers`, `forecast`, `routes`, `stock`.
- `finance`: simple interest with working steps and tests.
- Engine bridge: Python runs on the phone with Pyodide 314.0.8.
