# Design system

> Status: **approved 22 December 2026** for the app. The public website has its own dark look (black, violet, 3D scroll story), approved the same day. Tokens live at the top of `app/app.css`.

## Direction: Midnight + Gold hour

| From | Keep |
| --- | --- |
| **A, Midnight** (Linear, Raycast) | Quiet, sharp layout; a search bar that finds a customer or starts a sale; a thin trend line under the main number; dark mode that looks deliberate, not inverted |
| **B, Gold hour** (Apple Music, Stripe) | A rich hero card with green, gold and blue light behind the main number; customers as colourful album-style cards; "For you" tiles; a floating tab bar with a centre "+" |

## Screen layouts (mix of layout A and B, chosen 22 Dec)

- **Home, "Today first":** owed amount with late and due-this-week pills, four quick actions (New sale, Payment, Remind, Price check), a "Today" list with the action on each row, then this month's two numbers.
- **Customer, "album cover":** a full-width colour cover (red when late, green when paid up), Payments and Sales tabs, and Remind and Record payment fixed at the bottom.
- **New sale, three steps:** who and what, then the price with the price check shown big, then how they pay.

## Rules that already hold

- **One big number per screen,** with tabular figures so amounts line up.
- **Red only for late money.** Never as decoration.
- **Answer first, working on tap.** Every calculated number has a "Why?".
- **Plain words.** "People owe you", not "Accounts receivable".
- **Tap targets at least 44 px;** works at 360 px wide.
- **Fonts:** Plus Jakarta Sans for numbers and headings, Inter for text.
- **Ghana colours** (green, gold, red, black) carry meaning: green is money in, gold is due soon, red is late.
