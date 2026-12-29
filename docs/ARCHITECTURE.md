# System design

Akontaa is an **offline-first web app** (a progressive web app). Every screen reads and writes the phone's own book, so it works with no data. In the testers' version that book also has an online copy, which syncs when there is internet. The maths is written and tested in **Python**, and the phone runs JavaScript copies of it that must give the same answers.

There is no server of ours. GitHub Pages and Vercel serve plain files, and Supabase runs the database.

## The big picture

```mermaid
flowchart TB
    O[Shop owner's phone] --> APP[Akontaa screens<br/>HTML, CSS, JS]
    APP --> DB[(IndexedDB on the phone<br/>the main copy)]
    APP --> JS[Phone maths<br/>maths.js, rules.js, engines.js]
    PY[py/akonta engines<br/>the tested source of truth] -. same answers, checked on every push .-> JS
    DB <-->|testers' version, when online| SY[sync.js and online.js]
    SY <--> SB[(Supabase, London<br/>PostgreSQL and sign-in)]
    APP --> WA[WhatsApp<br/>reminder opens ready to send]
    SW[Service worker] -. keeps the app's files for offline .-> APP
    H[GitHub Pages or Vercel] -. first visit and updates .-> SW
    T[GitHub Actions] -. tests on every push .-> PY
```

## Two versions, one code

| | The app | The testers' version |
| --- | --- | --- |
| Path | `/app/` on GitHub Pages | `/testers/` on Vercel and GitHub Pages |
| Account | None; nothing is sent | Needed, invited emails only |
| Records | On the phone | On the phone, plus the online copy |
| Made by | `app/` as it is | `website/testers.sh`, a copy of `app/` |

`app/js/place.js` tells the code which one it is, and gives each its own storage names so their books never mix.

## The layers

| Layer | Files | Job | Knows nothing about |
| --- | --- | --- | --- |
| Screens | `app/index.html`, `app/js/main.js` | One function per screen and a small hash router | Formulas, storage details |
| Styles | `app/app.css` | The look, from the [design system](DESIGN_SYSTEM.md) | Behaviour |
| Ledger | `app/js/ledger.js` | Balances, lateness, who to chase, home figures, worked out from the records | Screens |
| Storage | `app/js/db.js` | IndexedDB on the phone; backup file export and import | The maths |
| Phone maths | `app/js/maths.js`, `app/js/rules.js`, `app/js/engines.js` | Fast copies of the Python functions the screens need | Screens |
| Insights glue | `app/js/insights.js` | Turns records into engine inputs: weekly sales, payer records, baskets, areas to visit, money recovered | Screens, storage |
| Accounts and syncing | `app/js/account.js`, `app/js/sync.js`, `app/js/online.js` | Sign-in screens; what waits to go up or come down; the only file that talks to the database | The maths |
| Online database | `supabase/migrations/` | Tables, the rules that keep each shop's records to itself, and limits | Screens |
| Maths engines | `py/akonta/**` | The tested source of truth: pure Python functions that return a `Result` | HTML, the browser, storage |
| Offline | `app/sw.js`, `app/manifest.webmanifest` | Opens the app from the phone, with or without data; downloads each new version whole, then switches (the version is filled in at deploy) | Everything else |

The most important rule: **the maths never imports anything web-related or storage-related.**

### Python and the phone

The price check runs on every keystroke, on cheap phones, offline. Downloading Python to the phone (Pyodide, the [first plan](decisions/0001-python-in-the-browser.md)) was too heavy for that, so the functions live twice:

- `py/akonta/` is the **source of truth**, tested against hand-worked answers.
- `app/js/maths.js`, `app/js/rules.js` and `app/js/engines.js` are line-by-line copies for the phone.
- `tests/test_parity.py`, `tests/test_engines_parity.py` and `tests/test_routes_reminders.py` run the JavaScript and the Python on the same inputs and fail if any answer, figure or working step differs.

## The data model

The phone's copy is in IndexedDB (database `akonta`, version 4; `akonta-testers` in the testers' version). The app is called Akontaa, but this name, the `akonta-…` keys and the `app: "akonta"` mark inside backup files must never be renamed: a phone would look in a new, empty place and an old backup would be refused.

```mermaid
erDiagram
    CUSTOMER ||--o{ SALE : buys
    SALE ||--o{ INSTALMENT : "is paid in"
    SALE ||--o{ PAYMENT : receives
    SALE ||--o{ REMINDER : "was reminded"
    ITEM ||--o{ SALE : "is sold in"
    CUSTOMER {
        string id
        string name
        string phone
        string area
        string note
        string lang
    }
    ITEM {
        string id
        string name
        number cost
        number price
        number qty
        number reorderAt
        string photo
    }
    SALE {
        string id
        date soldOn
        number count
        number price
        number cost
        number deposit
        string how
        string every
        string itemId
    }
    INSTALMENT {
        date due
        number amount
    }
    PAYMENT {
        date paidOn
        number amount
        string method
        string kind
    }
    REMINDER {
        date on
        string key
    }
    HISTORY {
        string at
        string action
        string what
    }
```

Stores: `customers`, `sales` (with their plan and reminders), `payments`, `items`, `settings` and `history`. A sale's balance, lateness and status are always **calculated** from its instalments and payments, never stored, so they can't drift out of step. Every change is added to `history`, which can't be edited and goes into backups. The PIN is kept only as a salted PBKDF2 hash. A refresh doesn't ask for it again: the open tab notes when it was last looked at in `sessionStorage`, which closing the app throws away.

## Accounts and syncing

Only in the testers' version for now. The reasons are in [decision 7](decisions/0007-online-copy-on-supabase.md).

- **The phone is the main copy.** A sale is saved on the phone first and never waits for the internet. Changes queue there and go up when there is a connection; other phones' changes come down.
- **Everyone has an account.** The first sign-in needs internet. After that the app works offline, and a sign-in that runs out doesn't stop the shop from selling. A phone stays signed in until nobody has opened Akontaa on it for 90 days, or the sign-in service says the sign-in is over.
- **Each record carries its shop**, and the database refuses anyone who isn't in that shop.
- **Stock goes up as changes** (+20, -1), not as a final count, so two phones selling offline both count.
- **History and stock changes can be added but never rewritten.**
- **If an older copy of the database is put back**, run `select private.mark_restored();` straight after. Every phone then compares its whole book once and sends again what is missing. Stock changes each have their own name, so none counts twice. Where a customer, sale or item differs, the phone that had seen the newest change decides.
- **Never sent:** the PIN, the backup password, and stock photos.
- **Who can join:** `private.testers` holds the invited emails, `private.tester_phones` the invited numbers, and `private.launch.open_to_all` opens it to everyone.

### Phone numbers

Built, and off until `PHONES` in `app/js/place.js` is true.

- A code proves the number once, at sign-up. Whoever types the code sets the password again, so someone who started an account with another person's number is left with nothing.
- The sign-in service makes and checks the codes. It calls `supabase/functions/send-sms`, which texts them through Arkesel.
- **Before switching on:** put `20261229190000_phone_accounts.sql` on the database; an Arkesel account with credit and an approved sender name; the function deployed with JWT checking off, and its secrets `ARKESEL_API_KEY`, `SMS_SENDER` and `SEND_SMS_HOOK_SECRET`; in Supabase, the phone provider and "Confirm phone" on, codes good for 10 minutes, and the Send SMS hook pointing at the function; the numbers invited; a real code received on MTN, Telecel and AT; new dates in `legal.js`.
- **Before opening to everyone:** a CAPTCHA, so nobody can spend the message credit by asking for codes.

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
    participant GH as GitHub Pages or Vercel
    P->>GH: first visit (needs data once)
    GH-->>P: app files
    P->>SW: install
    SW->>GH: save every file of the app
    Note over P,SW: from now on it works with no data
    P->>SW: later visits
    SW-->>P: saved app instantly
    SW->>GH: check for a new version when online
    Note over P,SW: a new version downloads whole, then switches in one go
```

## Quality targets

| Attribute | Target | How |
| --- | --- | --- |
| Correctness | Every answer matches its hand-worked example to the pesewa | pytest on every push |
| Speed | A new sale saved in under 20 seconds of tapping; answers under 100 ms | All maths runs locally |
| Offline | Every screen works in airplane mode after the first visit (and first sign-in) | Service worker, IndexedDB |
| Cheap phones | Smooth on a 2 GB Android at 360 px wide | Phone-first CSS, no framework |
| Privacy | The app sends no records. The testers' version sends them only to the shop's own online copy | Rules in the database for each shop; no analytics |
| Cost | GH₵0 a month while testing | Free plans of GitHub, Vercel and Supabase |

## Known risks

- **Lost phone.** In the app, records live on one phone, so Home asks for a backup every 7 days. In the testers' version, signing in on a new phone brings the book back.
- **Whoever runs the database account can read every shop's records.** The testers' privacy page says so.
- **Free plans have limits.** Supabase's makes no automatic backups and pauses after a week without use, so a job in a separate private repository makes a locked copy every night, keeps it 30 days and proves that it opens. Putting a copy back is not enough yet: phones remember what they already sent, so the app first needs a "the online copy was restored" signal; Vercel's is for non-commercial use.
- **Previews block some phone features.** Inside an embedded preview, pop-ups, print and the browser's confirm box are blocked, so the app uses its own confirm box and shows WhatsApp messages to copy there.

## Deployment

```mermaid
flowchart LR
    A[git push to main] --> B[GitHub Actions: pytest]
    B -- pass --> C[GitHub Pages publishes]
    B -- fail --> D[Stays on the last good version]
```

The testers' version is also served from Vercel (project `akonta`, address <https://useakonta.vercel.app>), which gives it a web address of its own. (Every site on `ragyamfi004.github.io` shares one browser storage.) Vercel reads `vercel.json` and runs `website/build-vercel.sh` on each push to `main`; it publishes only `/testers/`, not the website or the app, and ignores other branches. Vercel does not wait for the tests, so merge only when they pass. Its free plan is for personal, non-commercial use: move to a paid plan or another host before Akontaa earns money.

## Many shops at once

| Idea | In Akontaa | Where |
| --- | --- | --- |
| Work without the server | Every screen reads the phone's own book; only syncing needs the database | `app/js/db.js` |
| Backoff with jitter | After a failed try: about 15 s, 30 s, 60 s, up to 5 minutes, each partly random. Back online: a random moment in 30 s | `app/js/sync.js`, "when to sync by itself" |
| Rate limiting | A token bucket per person: 300 tokens, refilled at 2 a second. Empty means "429 Too Many Requests", and the phone backs off | `private.take_token()` |
| Storage limit | Each shop's bytes are counted as records are saved, 50 MB by default | `private.count_space()` |

To change a limit for everybody: `update private.limits set space = 100000000;`. For one shop: `update private.usage set space = 100000000 where shop_id = '...';`

Not limited yet: reading the tables directly instead of through `pull()` (only a person's own shop, never another's), and Supabase's own limit on renewing sign-ins, which counts by internet address. Phones on one mobile network can share an address, so check that limit before opening to everyone.
