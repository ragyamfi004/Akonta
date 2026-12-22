# Product

## The problem

Small Ghanaian businesses sell on credit every day: a phone paid off over four months, provisions taken now and paid on Friday. They track it in a notebook, in WhatsApp chats or in their heads. Money gets forgotten, chasing customers is awkward, and prices are often guessed, so some credit sales quietly lose money once the wait for payment is counted.

## Who it's for

| | |
| --- | --- |
| First customers | Phone and electronics sellers, provisions shops and market traders, susu groups, campus and church-network businesses that Robert can reach directly |
| Devices | Android and iPhone first, laptop second; WhatsApp is used daily |
| Language | A mix of English and Twi; plain words, no finance terms |
| Connection | Often slow or no data, so the app must work offline |

Still unknown, and being found out in [customer interviews](#how-we-learn): who decides to adopt it, what late payments cost a shop each month, and what they dislike about how they do it now.

## Version 1: the debt book that checks your prices

The one job version 1 must do so well that owners open it every week: **know who owes what, and when.**

| # | Screen | Must do |
| --- | --- | --- |
| 1 | Home | Total owed, late now, due this week, and a "chase today" list sorted by urgency |
| 2 | Customer | Balance, progress, the full payment timeline, and "remind" and "record payment" buttons |
| 3 | New sale | Customer, item, cost and price, how they'll pay; a live price check; the instalment plan |
| 4 | Price check | Lowest safe price, each step of the working, past margins on similar items |
| 5 | Reminder | Friendly, firm, final or Twi tone; opens WhatsApp with the message ready |

Version 1 has no accounts, no payments and no server.

## Later features

| Feature | Engine | When |
| --- | --- | --- |
| Likely sales next month | `forecast`: least squares | Break, days 8 to 9 |
| Reliable, slow and risky payer groups | `forecast`: Markov chain | Break, day 9 |
| Collection route | `routes`: shortest paths, nearest-neighbour tour | Break, day 10 |
| Reorder alerts | `stock`: EOQ and reorder point | Break, day 11 |
| MoMo number check digits | `routes`: number theory | After launch |
| Paid extras: backup across phones, staff access, reports | Needs a server and Data Protection Commission registration | When there are regular weekly users |

## How we learn

Before and during the build, Robert interviews 5 to 10 shop owners with the interview screen. Each interview records the business type, who records sales, how many customers owe, how they track it, what late money cost them last month, how they set prices, what annoys them, their phone, and how they reacted to the idea.

## How we'll know it works

| Measure | Target for the first month |
| --- | --- |
| Shops using it each week | 10 |
| Sales recorded per shop per week | 5 or more |
| Reminders sent | Half of late payments get a reminder |
| Owners who say they'd pay for extras | 3 |

## What Akonta never does

It never holds, moves or lends money, and never scores people for credit. Those activities need a Bank of Ghana licence. Akonta calculates, records and reminds.
