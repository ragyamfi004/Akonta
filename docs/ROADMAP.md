# Roadmap

Christmas break build, 22 December 2026 to 4 January 2027. Robert decides what gets built and approves every look before it ships.

## Done by 23 December

- The website with its 3D scroll story, and the app in the ledger-and-cloth look, in Ghana gold.
- The debt book: customers, sales, weekly or monthly instalments, payments, the live price check.
- All the maths features: forecast, payer groups, bought together, credit rule, will a debt be paid off, weekly plan, credit cost, supplier discount, best price, break-even, budget split, reorder, giving change.
- Stock with photos (camera, gallery or found online).
- Reminders in English, Twi, Ga, Ewe and Hausa; today's list; voice notes; money recovered.
- Safety: backup reminders, restore with undo, PIN lock, edit or delete with undo, change history, privacy page, "Report a problem".
- Shop health report as a PDF, and a guided tour for new shop attendants.

## Done 24 to 28 December

- The app made solid: no lost or half-saved records, back to the same screen after the PIN, new versions that switch whole.
- Quantities on a sale, and a password on backup files.
- The new look: every debt is a cloth on the loom, and the website has 3D people and a short film.
- Accounts and syncing, live in the testers' version for invited testers with made-up shops.
- Privacy and terms pages, security checks on every push, and limits so that many shops can sync at once.
- The name: Akonta became Akontaa.

## Next

| When | Build |
| --- | --- |
| Now | Testers try the app, accounts and syncing on real phones; what they find is fixed. A native speaker checks the Twi, Ga, Ewe and Hausa reminders |
| 1 Jan | Rest |
| 2 Jan | An Android app from the Akontaa we already have, for friends to install and test |
| 3 Jan | Design pass, and polish from shop-owner feedback |
| 4 Jan | Demo |
| Before any real customer's details go online | Data Protection Commission registration; a nightly copy of the database, and phones that send again whatever an older copy is missing |
| Before everyone gets accounts | The above; email sending for confirming addresses and resetting passwords; passwords of at least 8 in Supabase; Akontaa's own web address |
| Then | Switch on `OPEN` in `app/js/place.js`, update the privacy and terms pages and their dates, and take the new pictures for the website |

## Security

| When | Step | Who |
| --- | --- | --- |
| 24 Dec | Tampered backup files can't run code, the wait after wrong PINs survives a restart, and the app runs only its own code | Built |
| Now | Two-step login on GitHub and on the project's email account | Robert |
| 25 Dec | A password on backup files; older backups still open | Built |
| 25 Dec | Each shop can only ever read its own records, tested by trying to break in | Built |
| 28 Dec | Checks for leaked keys, loosened rules and planted code on every push, and a daily code scan | Built |
| With sign-ups | Tell owners to keep a screen lock on their phone, because the PIN doesn't scramble the records | Build |

## After the break

- 10 shops using it weekly.
- Android app on the Play Store: Google charges $25 once, and a new personal account usually needs 12 testers for 14 days in a row first.
- iPhone app later: Apple charges $99 a year and can turn down apps that only wrap a website.
- Customer accounts and each shop's own page (customers ask to buy on credit, the owner approves), once registration is in place.
- Check digits for MoMo numbers.
