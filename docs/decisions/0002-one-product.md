# 2. One product, with every course as an engine inside it

- **Status:** Accepted (replaces "One site for five products")
- **Date:** 22 December 2026

## Context

The first plan was Nkabom Labs: five separate maths tools, one per course. Five demos read as a student project, and none of them solves a problem that someone already pays to fix. The goal changed to a product that people use every week and that can earn money later.

## Decision

Build **Akontaa**, one app for small Ghanaian businesses that sell on credit. Financial maths is the front door, because "who owes me, and when" is the job shop owners do every day. The other four courses become engines that power features inside it:

| Engine | Course | Feature it powers |
| --- | --- | --- |
| `finance` | MATH 363 Financial Mathematics | Instalment plans, schedules, late interest, true cost |
| `solvers` | MATH 353 Analysis | Exact rates and lowest safe price, with a guaranteed accuracy |
| `forecast` | MATH 351 Linear Algebra | Likely sales next month, customer groups |
| `routes` | MATH 359 Discrete Mathematics | Collection and delivery routes, reminder rules, check digits |
| `stock` | MATH 355 Calculus of Several Variables | Best price, when and how much to reorder |

## Consequences

- Every feature has to answer "how does this help a shop owner?", which keeps the scope honest.
- The maths is still separated by course in `py/akonta/`, so each course's work can be shown on its own in a portfolio.
- The Nkabom Labs name and the five product pages are retired. The repository is renamed `akonta`.
- On 28 December 2026 Akonta was renamed Akontaa, Twi for calculations.
