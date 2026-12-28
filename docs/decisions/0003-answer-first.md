# 3. Answer first, working on tap

- **Status:** Accepted
- **Date:** 22 December 2026

## Context

Shop owners want the answer quickly, but they only trust a number they can check. Showing the working is what makes Akontaa different from a notebook or a spreadsheet.

## Decision

Every result card shows the headline number first, with a few supporting figures. A **Show working** button opens the numbered steps underneath. Every maths function returns its steps in the shared `Result` format.

## Consequences

- Clean screens, in the spirit of Linear and Stripe, with "Why?" one tap away.
- Every function must explain itself, which also makes the code easier to learn from and to test.
