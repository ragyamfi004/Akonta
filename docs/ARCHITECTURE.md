# System design

Akonta is an **offline-first web app** (a progressive web app) with a **Python maths engine that runs on the phone**. There is no server, no account and no database of ours. GitHub Pages serves plain files once; after that the phone does everything, even with no data.

## The big picture

```mermaid
flowchart TB
    O[Shop owner's phone] --> APP[Akonta screens<br/>HTML, CSS, JS]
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
| Screens | `index.html` and screen files | Structure and words | The maths, storage details |
| Styles | `assets/css/` | The look, from the [design system](DESIGN_SYSTEM.md) | Behaviour |
| Screen logic | `assets/js/ui.js` and screen scripts | Reads input, shows results, answer first | Formulas |
| Storage | `assets/js/store.js` (planned) | Saves and reads records in IndexedDB; export and import a backup file | The maths |
| Engine bridge | `assets/js/engine.js` | Loads Pyodide once, loads `akonta`, calls a function | Which screen is asking |
| Maths engines | `py/akonta/**` | Pure Python functions that return a `Result` | HTML, the browser, storage |

The most important rule: **the maths never imports anything web-related or storage-related.** That is what lets the same Python run on the phone and under `pytest`.

## The data model (version 1)

All records live on the owner's phone.

```mermaid
erDiagram
    CUSTOMER ||--o{ SALE : buys
    SALE ||--o{ INSTALMENT : "is paid in"
    SALE ||--o{ PAYMENT : receives
    ITEM ||--o{ SALE : "is sold in"
    CUSTOMER { string id; string name; string phone; string area; string note }
    ITEM { string id; string name; number cost; number usual_price }
    SALE { string id; date sold_on; number price; number cost; number deposit; string plan }
    INSTALMENT { date due_on; number amount }
    PAYMENT { date paid_on; number amount; string method }
```

A sale's balance, lateness and status are always **calculated** from its instalments and payments, never stored, so they can't drift out of step.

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

| Screen moment | Function (planned) | Engine |
| --- | --- | --- |
| New sale: the plan | `instalment_plan(price, deposit, count, every)` | `finance` |
| New sale: price check | `lowest_safe_price(cost, target_margin, months, rate)` | `stock` with `solvers` |
| Price check: true rate of a plan | `bisection(f, low, high, tolerance)` | `solvers` |
| Customer: late interest | `late_interest(amount, days, rate)` | `finance` |
| Reminder: which tone to suggest | `suggest_tone(days_late, times_paid, times_late)` | `routes` (logic rules) |
| Insights: next month | `forecast_sales(history)` | `forecast` |
| Insights: payer groups | `payer_groups(history)` | `forecast` |
| Insights: visit route | `collection_route(places, distances)` | `routes` |
| Insights: reorder | `reorder_point(daily_sales, lead_days, order_cost, holding_cost)` | `stock` |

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
- **Lost phone.** Records live on one phone. Weekly backup reminders, then paid sync later.

## Deployment

```mermaid
flowchart LR
    A[git push to main] --> B[GitHub Actions: pytest]
    B -- pass --> C[GitHub Pages publishes]
    B -- fail --> D[Stays on the last good version]
```
