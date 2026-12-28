# System design

Akontaa is an **offline-first web app** (a progressive web app) with a **Python maths engine that runs on the phone**. There is no server, no account and no database of ours. GitHub Pages serves plain files once; after that the phone does everything, even with no data.

## The big picture

```mermaid
flowchart TB
    O[Shop owner's phone] --> APP[Akontaa screens<br/>HTML, CSS, JS]
    APP --> DB[(IndexedDB on the phone<br/>customers, sales, payments)]
    APP --> E[engine.js<br/>starts Pyodide once, calls Python]
    E --> PY[Pyodide<br/>Python compiled to WebAssembly]
    PY --> M[py/akonta engines]
    M --> F[finance · MATH 363]
    M --> S[solvers · MATH 353]
    M --> FC[forecast · MATH 351]
    M --> R[routes · MATH 359]
    M --> ST[stock · MATH 355]
    APP --> WA[WhatsApp<br/>reminder opens ready to send]
    SW[Service worker] -. caches app and engine for offline .-> APP
    GH[GitHub Pages] -. first visit and updates .-> SW
    T[GitHub Actions] -. pytest on every push .-> M
```

## The layers

| Layer | Files | Job | Knows nothing about |
| --- | --- | --- | --- |
| Screens | `app/index.html`, `app/js/main.js` | One function per screen and a small hash router | Formulas, storage details |
| Styles | `app/app.css` | The look, from the [design system](DESIGN_SYSTEM.md) | Behaviour |
| Ledger | `app/js/ledger.js` | Balances, lateness, who to chase, home figures, worked out from the records | Screens |
| Storage | `app/js/db.js` | IndexedDB on the phone; backup file export and import | The maths |
| Phone maths | `app/js/maths.js`, `app/js/rules.js`, `app/js/engines.js` | Fast copies of the Python functions the screens need | Screens |
| Insights glue | `app/js/insights.js` | Turns records into engine inputs: weekly sales, payer records, baskets, areas to visit, money recovered | Screens, storage |
| Maths engines | `py/akonta/**` | The tested source of truth: pure Python functions that return a `Result` | HTML, the browser, storage |
| Offline | `app/sw.js`, `app/manifest.webmanifest` | Opens the app from the phone, with or without data; downloads each new version whole, then switches (the version is filled in at deploy) | Everything else |

The most important rule: **the maths never imports anything web-related or storage-related.**

### Python and the phone

The price check runs on every keystroke, on cheap phones, offline. Waiting for Pyodide there would break the "sale in 20 seconds" target, so the functions the screens need live twice:

- `py/akonta/` is the **source of truth**, tested against hand-worked answers.
- `app/js/maths.js` and `app/js/rules.js` are line-by-line copies for the phone.
- `tests/test_parity.py`, `tests/test_engines_parity.py` and `tests/test_routes_reminders.py` run the JavaScript and the Python on the same inputs and fail if any answer, figure or working step differs.

## The data model (version 1)

All records live on the owner's phone, in IndexedDB (database `akonta`, version 3). The app is called Akontaa, but this name, the `akonta-…` keys and the `app: "akonta"` mark inside backup files must never be renamed: a phone would look in a new, empty place and an old backup would be refused.

```mermaid
erDiagram
    CUSTOMER ||--o{ SALE : buys
    SALE ||--o{ INSTALMENT : "is paid in"
    SALE ||--o{ PAYMENT : receives
    SALE ||--o{ REMINDER : "was reminded"
    ITEM ||--o{ SALE : "is sold in"
    CUSTOMER { string id; string name; string phone; string area; string note; string lang }
    ITEM { string id; string name; number cost; number price; number qty; number reorderAt; string photo }
    SALE { string id; date soldOn; number price; number cost; number deposit; string how; string every; string itemId }
    INSTALMENT { date due; number amount }
    PAYMENT { date paidOn; number amount; string method; string kind }
    REMINDER { date on; string key }
    HISTORY { string at; string action; string what }
```

Stores: `customers`, `sales` (with their plan and reminders), `payments`, `items`, `settings` and `history`. A sale's balance, lateness and status are always **calculated** from its instalments and payments, never stored, so they can't drift out of step. Every change is added to `history`, which can't be edited and goes into backups. The PIN is kept only as a salted PBKDF2 hash.

## The Result contract

Every public maths function returns the same shape, so one set of components can show any answer with its working.

```python
@dataclass
class Result:
    answer: float            # the headline number
    label: str               # "Each monthly payment"
    unit: str = "GHS"
    steps: list[str]         # numbered working, plain text
    stats: dict[str, float]  # small figures under the answer
    table: list[dict] | None # e.g. a payment schedule
```

## Where each engine is used

| Screen moment | Function | Engine |
| --- | --- | --- |
| New sale: the plan | `instalment_plan(price, deposit, count, first_due, every)` | `finance.plans` |
| New sale: price check | `lowest_safe_price(...)`, `profit_check(...)`, weekly or monthly wait | `stock.pricing` |
| Customer: weekly plan, credit cost, supplier discount | `weekly_plan`, `credit_cost`, `supplier_discount` | `finance.credit` |
| Customer: give more credit? | `credit_rule(owed, days_late, times_late, limit, late_days)` | `routes.logic` |
| Customer: will it be paid off? | `will_it_clear(balance, payments)` | `solvers.analysis` |
| Reminder: which tone to suggest | `suggest_tone(...)` | `routes.reminders` |
| Insights: next week | `sales_forecast(weekly)` | `forecast.patterns` |
| Insights: payer groups, bought together | `payer_groups(people)`, `bought_together(baskets)` | `forecast.patterns` |
| Insights: the till's change | `give_change(price, paid)` | `routes.logic` |
| Insights: best price, budget, reorder, break-even | `best_price`, `budget_split`, `reorder_plan`, `break_even_sales` | `stock.optimise`, `solvers.analysis` |

## Offline and updates

```mermaid
sequenceDiagram
    participant P as Phone
    participant SW as Service worker
    participant GH as GitHub Pages
    P->>GH: first visit (needs data once)
    GH-->>P: app files
    P->>SW: install
    SW->>GH: cache app, Pyodide and py/akonta
    Note over P,SW: from now on it works with no data
    P->>SW: later visits
    SW-->>P: cached app instantly
    SW->>GH: check for a new version when online
```

## Quality targets

| Attribute | Target | How |
| --- | --- | --- |
| Correctness | Every answer matches its hand-worked example to the pesewa | pytest on every push |
| Speed | A new sale saved in under 20 seconds of tapping; answers under 100 ms | All maths runs locally |
| Offline | Every version 1 screen works in airplane mode | Service worker, IndexedDB |
| Cheap phones | Smooth on a 2 GB Android at 360 px wide | Phone-first CSS, no framework |
| Privacy | No personal data leaves the phone | No server, no analytics with personal data |
| Cost | GH₵0 a month | GitHub Pages and Actions |

## Known risks

- **Pyodide size.** It's a large first download on slow data. If interviews show that's a problem, the debt book runs in plain JavaScript and Pyodide loads only for the heavier insights.
- **Lost phone.** Records live on one phone. Home asks for a backup every 7 days; sync across phones comes later.
- **Previews block some phone features.** Inside an embedded preview, pop-ups, print and the browser's confirm box are blocked, so the app uses its own confirm box and shows WhatsApp messages to copy there.

## Deployment

```mermaid
flowchart LR
    A[git push to main] --> B[GitHub Actions: pytest]
    B -- pass --> C[GitHub Pages publishes]
    B -- fail --> D[Stays on the last good version]
```

The testers' version can also be served from Vercel (project `akonta`, address <https://akonta-beige.vercel.app>), which gives it a web address of its own. (Every site on `ragyamfi004.github.io` shares one browser storage.) Vercel reads `vercel.json` and runs `website/build-vercel.sh` on each push to `main`; it publishes only `/testers/`, not the website or the app, and ignores other branches. Vercel does not wait for the tests, so merge only when they pass. Its free plan is for personal, non-commercial use: move to a paid plan or another host before Akontaa earns money.

## Many shops at once

| Idea | In Akontaa | Where |
| --- | --- | --- |
| Work without the server | Every screen reads the phone's own book; only syncing needs the database | `app/js/db.js` |
| Backoff with jitter | After a failed try: about 15 s, 30 s, 60 s, up to 5 minutes, each partly random. Back online: a random moment in 30 s | `app/js/sync.js`, "when to sync by itself" |
| Rate limiting | A token bucket per person: 300 tokens, refilled at 2 a second. Empty means "429 Too Many Requests", and the phone backs off | `private.take_token()` |
| Storage limit | Each shop's bytes are counted as records are saved, 50 MB by default | `private.count_space()` |

To change a limit for everybody: `update private.limits set space = 100000000;`. For one shop: `update private.usage set space = 100000000 where shop_id = '...';`

Not limited yet: reading the tables directly instead of through `pull()` (only a person's own shop, never another's), and Supabase's own limit on renewing sign-ins, which counts by internet address. Phones on one mobile network can share an address, so check that limit before opening to everyone.
