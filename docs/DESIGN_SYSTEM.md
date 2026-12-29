# Design system

> Status: **ledger and cloth, in Ghana gold**, chosen by Robert on 22 December 2026: no purple, no gradients, no glows. On 26 December everything that still looked like a template was taken out (see "What we don't use"). Tokens live at the top of `app/app.css`; the "Ledger and cloth" section below is the current rule set.

## Direction

- **Dark first:** true black background, charcoal and graphite layers, soft white text, muted grey metadata. A light look is available in Settings.
- **Colours: "Ghana gold"** (Robert chose it 22 Dec, replacing violet because violet on black looked generic). Warm black `#0b0906`, gold for actions `#e3a92b` / `#f2c14e`, forest green `#0e4d36` / `#2f9e6e`, kente red `#e8604a` only for late money. The interface stays neutral; colour comes from the customer covers (gold, green and red sets in `ART`). The logo is a gold cedi coin (`app/coin.svg`).
- **Artwork:** every customer gets their own generated "album artwork" (a three-colour mesh from their name, with initials). It appears on cards, lists, the home stack and the customer page.
- **Type:** Archivo everywhere, a little wide for titles, like a shop's painted sign. Figures are all one width, so amounts line up.
- **Materials:** paper, ink lines and cloth. Bars are solid and sit on the edge of the screen. Corners are nearly square (3 to 8 px).

## Screen layouts

- **Home ("Today"):** title, search, then a page of the account book: the amount owed with two lines under it, and a line each for late, due this week and came in this week. One bar of four quick actions, "Chase first" with Remind or Paid on each row, this month's figures, then the customers' covers.
- **Customers:** an artwork grid, like an album library.
- **Customer:** an album page. Big artwork, name, amount left, Remind and Record payment buttons, payments listed like tracks, all sales beside them on computers.
- **Up next:** a bar above the tabs with the most urgent customer and a one-tap Remind or Pay.
- **New sale:** three steps (who and what, price with the price check, how they pay).
- **Computers:** sidebar, two columns, centred pop-ups, scaling on big monitors.

## Depth and motion

- CSS 3D only inside the app (artwork that tilts toward the pointer on computers), so it stays fast on 4 GB machines and cheap phones. Real WebGL 3D lives on the website.
- Opening a page turns the book forward, going back turns it back, and changing tab doesn't slide. When the amount owed changes, only the figures that are different roll over. A box that needs fixing shakes once. Lists don't fade in. All motion is off with "reduce motion".

## Rules that already hold

- **One big number per screen,** with tabular figures so amounts line up.
- **Red only for late money.** Never as decoration.
- **Answer first, working on tap.** Every calculated number has a "Why?".
- **Plain words.** "People owe you", not "Accounts receivable".
- **Tap targets at least 44 px;** works at 360 px wide.
- **Ghana colours** (green, gold, red, black) carry meaning: green is money in, gold is due soon, red is late.

## Ledger and cloth (22 Dec 2026)

Robert's bar: Akontaa is for established business people, so it must never look like a generic template. No purple. No gradient glows.

- **Flat surfaces only.** No colour fades or glows anywhere; depth comes from layering and thin lines.
- **Woven covers.** Each customer's cover is a cloth woven from their name, thread by thread (`cover()` in `app/js/cloth.js`): strips side by side, each changing between plain weave and one of six stepped patterns, with a plain hem for the initials. Gold, forest green, kente red, black, brown and cream only. Built the way strip cloth is, but the patterns are Akontaa's own and carry no traditional name.
- **The ledger page.** The Today card, the website's notebook card and its closing call are debt-book pages: faint ruled lines and a red margin line. Price checks get a coloured margin: red loss, gold thin, green good.
- **Ledger numbers.** A total has two lines under it, as in an account book. Lists are ruled lines on the page, not boxes.
- **The hem.** A narrow strip of the shop's or customer's own cloth (`edge()` in `app/js/cloth.js`) edges the Home page, the customer page and the website.
- **The tied book.** A backup is drawn as the shop's own account book, bound in its cloth. The band pulls across as the password is typed, and the cedi coin closes it. Passwords are written on ledger lines.
- **Tally marks.** How many were sold is counted on a ledger line in market tally marks, and the total is written like the foot of an account: dotted leader, double gold underline.
- **The shop front.** Signing up is opening a shop (`app/js/front.js`, drawn with `app/js/folk.js`). The shutter shows how far along the form is, the sign and awning carry the typed name, and the gold coin is the lock. It is loaded only on these screens, repeats nothing the words don't say, and stands still for reduced motion.
- **Paid in full.** When the last payment of a sale is recorded, the customer's finished cloth unrolls down the screen with PAID and the cedi coin, for two seconds (skipped for reduced motion). Taps go through it. It is the only celebration in the app.

## The loom (27 Dec 2026)

A debt is a cloth on the loom (`app/js/loom.js`). It is woven as far as the customer has paid, the bare threads are what they still owe, and a red thread marks the place when a payment is late.

- **Cloth never speaks alone.** The amount, the date and the word "late" always stand beside it, so nobody has to read the pattern or the colour.
- **One meaning.** Use the loom only for a share of money that is paid. Stock uses folded cloth (one fold for each piece, up to six) and weekly takings use lengths of cloth.
- **Movement is the news.** A cloth moves only when its share has changed since it was last seen, once on opening Home, and when it travels between a list and the customer's page. With reduced motion it is simply in its new place.
- **Keep it light.** A cloth is one small repeating picture kept as a style rule. The first few are drawn at once, the rest while the phone is idle.

## Waiting (27 Dec 2026)

One drawing for every wait (`app/js/wait.js`): a shuttle at work. No spinners, grey blocks or percentages.

- **On a thing that is busy** (`working(el)`): a strip of cloth pulled along its lower edge. Every button that goes through `once()` has it already.
- **Where a place is still empty** (`LOOM`): a small loom that keeps weaving, always with words saying what is coming.
- **Only real waits.** Nothing shows in the first quarter of a second, nothing is held back so that it can be seen, and it stops as soon as the job does.
- **Before anything else.** The loom's own styles are in `app/index.html`, and `app.css` is linked below the opening screen, so the loom shows on a weak signal while the rest is still coming. Keep it that way.
- **It isn't a debt.** A loader has no name, amount or red thread, and never stands for a share of anything.

## Written in the book

- **Forms** are ruled lines: the label above, the answer at 18 px, a line under it that turns gold while writing and red when something is wrong. No filled boxes.
- **A name and what it comes to** share one line joined by dots (`.led`), as on the Settings page and in worked examples (`worked()`). The gold rule under a heading starts such a list.
- **The answer is the large thing.** Insights and Stock put the figure first and explain it in small text.
- **Show, don't describe:** a setting that changes sums shows an example worked out with the shop's own settings.
- The painted shop front at the top of Settings stands still.

## What we don't use (26 Dec 2026)

These are the signs of a template. Leave them out of anything new:

- Pill buttons, badges and chips used as decoration; small capital labels above titles; 01, 02, 03 on things that aren't steps.
- Grids of matching rounded cards; icons in little square tiles; a coloured line down the side of a card.
- Frosted glass, floating bars, a second colour inside a headline, unlabelled squiggle charts, things fading in as you scroll.
- Typewriter-style type for ordinary figures.

## The website

Flat fields of Ghana colour that run edge to edge: paper for Ama's notebook, then green, gold and brown for the jobs Akontaa does, each with a real picture of the app. The sum behind GH₵1,750 is worked out in full, and matches what the app says. The 3D cedi is solid gold and stands in front of a hanging cloth. Typing a shop's name weaves that shop's own cloth, row by row, and the app opens with the name already filled in. The price check runs `app/js/maths.js`, the same code as the app (`website/src/page.js`, which works without 3D). The cloth ends in a straight cut beside the words, never a fade. The 3D is drawn only while the top of the page is on screen. When the app's screens change, take the pictures in `assets/site/` again. Movement below the 3D is in `website/src/moves.js`: every part acts out what its words say, never a plain fade-in, and only transform, opacity and clip-path move. The app pictures move by cutting pieces from the same file, so when a picture is retaken, check the positions listed there. When the 3D changes, run `node website/poster.mjs`: it takes the still pictures that show until the 3D is ready.

### The film (27 Dec 2026)

`website/src/film.js` draws one debt from sale to payment. Poster-sized words, flat colour, ink outlines and Akontaa's own cloth. Every picture depends only on the time, so any moment can be drawn and checked. People move at 12 drawings a second. New scenes must read in both the wide and the tall frame.

**In 3D.** `website/src/models.js` gives Ama, Efua, the fridge and the coin 3D bodies: smooth clay shapes, matt cloth, one light from the upper left, real shadows on themselves, no outline. `folk.js` still says where everyone stands and how they move, and draws them flat when there is no 3D, so any new pose works in both. The app itself uses only the flat drawings.

The film's people also stand on the page (`PEOPLE` in the same file, `shop()` in `app/js/folk.js`): each acts out its band for five seconds when reached, then rests. The shop's signboard and awning carry the name the visitor typed at the top.
