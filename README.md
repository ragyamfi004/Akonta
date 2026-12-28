# Akontaa

**The debt book that checks your prices.** A free, offline app for small Ghanaian businesses that sell on credit. It keeps track of who owes what and when, sends polite WhatsApp reminders, and checks every price before you sell.

*Akontaa* is Twi for calculations. It was called Akonta until December 2026; that spelling also means brother-in-law.

> Status: beta, 23 December 2026. The website is at <https://ragyamfi004.github.io/Akonta/> and the app at <https://ragyamfi004.github.io/Akonta/app/>. See the [roadmap](docs/ROADMAP.md).

## Who it's for

Phone sellers, provisions shops, market traders, susu groups and campus businesses: anyone who lets customers "take it now and pay small small", and keeps track in a notebook or in their head.

## What it does

| Feature | What the owner sees | Maths engine |
| --- | --- | --- |
| Debt book | Who owes what, who is late, what's due this week, who to chase first | `finance` (MATH 363) |
| Instalment plans | Weekly or monthly, with deposit, payments and dates, made in seconds | `finance` (MATH 363) |
| Price check | "You'd make 9%. Try GH₵1,700 to stay safe", counting the wait for weekly or monthly payments | `stock` (MATH 355), `solvers` (MATH 353) |
| Credit tools | Weekly plan for a debt, true cost of credit, supplier discount, credit rule (OK, Careful, Stop), will a debt be paid off | `finance`, `routes` logic, `solvers` |
| Reminders | Today's list, one tap each, in English, Twi, Ga, Ewe or Hausa; voice notes; money recovered after reminders | `routes` rules (MATH 359) |
| Stock | Every item with its photo, cost, price and count; sales take one off; prices below the profit target flagged | `stock` (MATH 355) |
| Insights | Likely sales next week, steady, slow and risky payers, items bought together | `forecast` (MATH 351) |
| Till | Tap items to add them up, then see the change to give in the fewest notes | `routes` (MATH 359) |
| Shop tools | Best price, break-even, restock budget split, when to reorder | `stock`, `solvers`, `routes` |
| Shop health report | One page for the month, saved as a PDF | all |
| Safety | Backup reminders and restore with undo, PIN lock, edit or delete with undo, change history | |

## Why it's different

- **Works with no data.** Everything runs on the phone, and records stay there.
- **Numbers you can trust.** Every formula is tested against answers worked out by hand, and the phone's copy is checked against the Python on every push.
- **Built for Ghana.** Cedis, MoMo, local terms, and reminders that sound like a person, not a bank.
- **Free.** No sign-up and no payment. Paid extras come later, once people rely on it.

## Quick start

You need Python 3.12 or newer and Git. On Windows, use WSL.

```bash
git clone https://github.com/ragyamfi004/akonta.git
cd akonta

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
pytest                      # run the maths tests

python3 -m http.server 8000 # then visit http://localhost:8000/app/
```

## Repository layout

```text
akonta/
├── index.html              the website (front page), with the 3D scroll story
├── website/src/            the 3D scene's source (plain WebGL, no library); `npm run build` makes assets/site/hero.js
├── app/                    the Akontaa app (offline web app)
│   ├── index.html  app.css  sw.js  manifest.webmanifest
│   └── js/                 main (screens), ledger, db (storage), insights (records to engine inputs),
│                           maths, rules and engines (phone copies of the Python)
├── assets/site/hero.js     the built 3D bundle the front page loads
├── assets/js/
│   ├── engine.js           loads Pyodide once and calls the Python maths
│   └── ui.js               draws a Result: answer first, working on tap
├── py/akonta/              the maths engine (plain Python, no web code)
│   ├── core/               money rounding, the shared Result format
│   ├── finance/            MATH 363: plans, schedules, interest
│   ├── solvers/            MATH 353: bisection, Newton, error bounds
│   ├── forecast/           MATH 351: least squares, Markov chains
│   ├── routes/             MATH 359: graphs, logic, check digits
│   └── stock/              MATH 355: best price, reorder levels
├── tests/                  pytest, one test per hand-worked answer
├── docs/                   product, system design and decisions
└── .github/workflows/      tests and deployment
```

## Documentation

| Document | Read it to learn |
| --- | --- |
| [Product](docs/PRODUCT.md) | Who it's for, the problem, every feature and how we'll know it works |
| [System design](docs/ARCHITECTURE.md) | How the app, the offline storage and the maths engines fit together |
| [Design system](docs/DESIGN_SYSTEM.md) | The look: ledger and cloth, in Ghana gold |
| [Testing](docs/TESTING.md) | How every answer is checked |
| [Decisions](docs/decisions/) | Why we chose what we chose |
| [Roadmap](docs/ROADMAP.md) | What gets built, and when |
| [Contributing](CONTRIBUTING.md) | How to add a feature the right way |
| [Changelog](CHANGELOG.md) | What changed |

## Author

Built by **Robert Adjei Gyamfi**, BSc Mathematical Sciences, University of Ghana.

## Licence

[MIT](LICENSE)
