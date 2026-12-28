# Akontaa

**The debt book that checks your prices.** A free app for small Ghanaian businesses that sell on credit. It keeps track of who owes what and when, writes polite WhatsApp reminders, and checks every price before you sell. It works with or without internet.

*Akontaa* is Twi for calculations. It was called Akonta until December 2026; that spelling also means brother-in-law.

> Status: beta, 28 December 2026. See the [roadmap](docs/ROADMAP.md) and the [changelog](CHANGELOG.md).

| | Address | Account | Where records are kept |
| --- | --- | --- | --- |
| Website | <https://ragyamfi004.github.io/Akonta/> | | |
| The app | <https://ragyamfi004.github.io/Akonta/app/> | None yet | On the phone only |
| Testers' version | <https://useakonta.vercel.app> | Email and password, invited testers only | On the phone, with an online copy |

The two versions are the same code. Accounts open to everyone once Akontaa is registered with Ghana's Data Protection Commission and can send emails. Until then testers use made-up shops, not real customers' details.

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
| Safety | Backup files with a password, weekly backup reminders, restore with undo, PIN lock, edit or delete with undo, change history | |
| Accounts (testers' version) | Create an account, sign in on a new phone and get the whole book back, sign out a lost phone, delete everything | |

## Offline and online

- **Offline first.** After the first visit the app opens and saves with no internet, on every screen. Only finding stock photos online and opening WhatsApp need a connection.
- **Then it syncs (testers' version).** Work done offline waits on the phone and goes up when the internet is back. Home says when everything is synced.
- **Two phones, one shop.** Both can sell from the same stock with no internet, and both sales count.
- **Each shop's book is its own.** The database itself refuses anyone who isn't in that shop, and the tests try to break in on every push.

The online copy is a PostgreSQL database on Supabase, in London. The PIN, the backup password and stock photos never leave the phone. [How it works](docs/ARCHITECTURE.md#accounts-and-syncing).

## Why it's different

- **Numbers you can trust.** Every formula is tested against answers worked out by hand, and the phone's copy is checked against the Python on every push.
- **Built for Ghana.** Cedis, MoMo, local terms, and reminders that sound like a person, not a bank.
- **Every debt is a cloth.** It is woven as far as the customer has paid; bare threads are what they still owe.
- **Free.** Paid extras come later, once people rely on it.

## Quick start

You need Python 3.12 or newer, Node.js 22 or newer (some tests run the phone's JavaScript) and Git. The database tests also need PostgreSQL and are skipped without it. On Windows, use WSL.

```bash
git clone https://github.com/ragyamfi004/akonta.git
cd akonta

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
pytest                      # maths, syncing, security and database tests

python3 -m http.server 8000 # then visit http://localhost:8000/app/
```

## Repository layout

```text
akonta/
├── index.html              the website
├── privacy/  terms/        the website's legal pages (their words live in app/js/legal.js)
├── website/                the website's source: 3D, film and moving parts; `npm run build` makes assets/site/*.js
├── assets/site/            the website's built scripts and pictures
├── app/                    the Akontaa app (offline web app, plain JavaScript)
│   ├── index.html  app.css  sw.js  manifest.webmanifest
│   └── js/                 main (screens), db (storage), ledger (balances), lock (backup password),
│                           maths, rules and engines (phone copies of the Python), insights,
│                           account, online and sync (sign-in and the online copy),
│                           cloth, loom, coin, folk, front and wait (what is drawn), legal, place
├── py/akonta/              the maths engine (plain Python, no web code)
│   ├── core/               money rounding, the shared Result format
│   ├── finance/            MATH 363: instalment plans, simple interest, the cost of credit
│   ├── solvers/            MATH 353: bisection, geometric series
│   ├── forecast/           MATH 351: least squares, k-means, co-occurrence
│   ├── routes/             MATH 359: logic rules, shortest route, giving change
│   └── stock/              MATH 355: safe price, best price, budget split, reorder amount
├── supabase/migrations/    the online database: tables, each shop's rules, limits
├── tests/                  maths, syncing, security, database break-ins, and the app used like a shop
├── docs/                   product, system design and decisions
├── assets/js/              an early loader that runs the Python in a browser; the app doesn't use it now
├── vercel.json             how the testers' version is served
└── .github/workflows/      tests, daily security scan and deployment
```

The app is called Akontaa. Folders and storage still say `akonta` on purpose, so that nobody's saved records are lost.

## Documentation

| Document | Read it to learn |
| --- | --- |
| [Product](docs/PRODUCT.md) | Who it's for, the problem, every feature and how we'll know it works |
| [System design](docs/ARCHITECTURE.md) | How the app, the offline storage, syncing and the maths engines fit together |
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
