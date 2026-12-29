# Changelog

All notable changes to Akontaa. Newest first.

## [Unreleased]

### Changed (29 Dec): the screens read like the shop's own account book
- Settings opens with the shop itself, painted with its own name and cloth. Each row is a name, a dotted line and how it is set now.
- New sales and Credit show what a change means, like Prices already did: the dates and amounts of a sale made today, and how many customers the credit rule stops.
- Every form is written on ruled lines instead of grey boxes, with larger letters.
- New sale shows the last customers and the best sellers to tap before anything is typed.
- Insights gives the answer first. Stock shows how many are left as the large figure; what the remaining stock cost is on the item.
- Amounts and days on Home and Reminders are no longer cut off on small phones, and small grey text is larger.

### Changed (29 Dec): Settings in sections
- Settings is grouped under Your shop, Selling, Safety and records, This app, and Help and rules. Change history now sits with the PIN and backups. Nothing was removed.

### Changed (29 Dec): fewer interruptions from the PIN and the sign-in
- Refreshing the page no longer asks for the PIN. It is still asked for when Akontaa is closed and opened again, and after it has been out of sight for the time set in Settings. Refreshing the PIN screen itself doesn't get past it.
- A phone stays signed in for as long as Akontaa is used on it. After 90 days without being opened, it asks to sign in again before syncing; the book stays open on the phone.
- A block or an odd answer on the way to the database no longer signs the shop out.

### Added (28 Dec): nothing is lost when an older database copy is put back
- Phones notice that the online copy is older than what they had seen, and send the missing records, edits and stock changes again. Before, they believed everything was already online.
- If a shop is no longer online at all, signing up again with the same email brings the book on the phone into the new account.

### Prepared (28 Dec): accounts in the normal app, switched off
- A shop that already uses Akontaa keeps opening its book as before. Home offers an account, and the whole book is copied into it. Nothing is taken off the phone.
- After signing up, the shop sees how many records are left to copy, then that the whole book is online. If the internet goes in the middle, the rest goes up later.
- `OPEN` in `app/js/place.js` switches it on. The roadmap lists what must be done first.

### Added (28 Dec): nightly backups of the online database
- A locked copy of the testers' database is made every night in a private repository, kept for 30 days, and proved to open each time.
- The testers' privacy page says so, and says that a deleted account leaves the backups within 30 days.

### Documentation (28 Dec)
- The README, system design, product, roadmap and testing pages describe Akontaa as it is today: offline and online, accounts and syncing in the testers' version, and maths that runs on the phone as JavaScript checked against the Python.

### Changed (28 Dec): Akonta becomes Akontaa
- The app, the website, the film, the privacy and terms pages and the backup file's name all say **Akontaa**, the Twi word for calculations. "Akonta" also means brother-in-law.
- Records, sign-ins, PINs and old backup files carry on as before: the names the phone stores things under (`akonta`, `akonta-session` and so on) stay as they were on purpose, and so do the web addresses.

### Security (28 Dec): a full check, and checks that repeat
- A made-up backup file could plant its own content in a few boxes (cost, stock warning, settings) through figures the app didn't check. Those are now shown as plain words, and a setting that should be a number but isn't goes back to the usual one. The app already refused to run code planted that way.
- New database tables and functions start closed. Before, each one had to be closed by hand.
- The testers' address tells browsers never to show Akontaa inside another website, and that it doesn't use the camera feed, microphone or location.
- Every change is now tested for leaked keys, loosened page rules and code planted in a book, and GitHub's CodeQL scans the code daily. The outside steps that publish Akontaa are fixed to exact versions.

### Fixed (27 Dec): no empty dark page on a weak signal
- The app shows its small loom as soon as the page itself arrives. Before, a phone waited for the whole look of the app first: about 8 seconds of empty screen on a very weak connection.
- Browsers from before 2022-23 that don't know the newer screen height (`svh`) get a plain one, so the website's opening doesn't fold away there.

### Changed (27 Dec): quick with hundreds of customers
- Customers, Stock, Reminders, Home and Insights open much sooner in a big shop. Each sale now takes its own payments from piles sorted once, instead of reading every payment in the shop.
- Cloths are drawn a few at a time while the phone is idle, folded cloths with the same yarn share one picture, and rows far down a list are worked out only when they come near the screen.

### Added (27 Dec): you can see Akontaa working
- Wherever somebody really waits, a shuttle carries a strip of Akontaa's cloth along the button or picture that is busy: saving, backups, the PIN, photos, signing in, syncing. Where a place is still empty, a small loom weaves with a few words: a slow first opening, finding pictures, the first online copy, the website's film and shop.
- It appears only after a quarter of a second, so anything instant looks as it did, and it never adds time. With reduced motion it stands still.
- The Account page redraws itself when the first online copy is finished.

### Changed (27 Dec): a lighter website
- The gold cedi, its cloth and the 3D phone are drawn by Akontaa's own code (7 KB compressed) in place of a general 3D library (152 KB). On a slow phone the opening no longer freezes, and the 3D arrives about two seconds sooner on a slow connection.
- Left alone, the opening draws 30 pictures a second, and every frame again as soon as the reader moves. Phones that would have to draw 3D with their processor keep the still picture.
- Ama and Efua are prepared a piece at a time before they are reached, and the fridge is drawn once and reused.

### Changed (27 Dec): Ama and Efua in 3D
- On the website Ama, Efua, the fridge and the coins are now 3D models, in the film, beside the app's pictures and at the shop. They keep their cloth and everything they do. Ama's headwrap is tied in a pleated fan.
- They are modelled in code and drawn without a 3D library: 8 KB more to fetch, and only when the reader gets near them. They rest when nothing is happening.
- A phone without 3D gets the drawn people as before. If 3D turns out slow, it is drawn less finely, and then the drawn people take over.

### Added (27 Dec): ready for a rush of shops
- Phones spread themselves out. When the internet comes back, each phone picks its own moment in the next half minute. After a failed try it waits longer each time, up to 5 minutes, and partly by luck, so phones that failed together don't return together. "Sync now" still goes straight through.
- Database: one person can make 300 requests in a rush, then 2 a second. One shop can store about 50 MB and 300 pictures. The limits are in `private.limits`.
- Account says when Akontaa is very busy, or when the online copy is full, instead of blaming the internet.

### Fixed (27 Dec)
- Website: "Try it with something you sell" answers new numbers again after the sum has added itself up on screen.

### Changed (27 Dec): signing up is opening your shop
- A painted shop front stands above the sign-up and sign-in screens. The shutter rises as the form is filled in, the sign and the awning's cloth follow the shop name as it is typed, and on "Your account is ready" the shop opens and the first customer walks in.
- The gold coin is the lock on the shutter: it turns while Akontaa works, and a wrong password rattles it. Signed out, the shutter is down with a Closed sign. On a new phone the shutter lifts as the book arrives.
- Accounts work exactly as before, and every screen works without the drawing. It rests whenever nothing is moving.
- The website's film and the app now draw Ama, Efua and the shop from one file, `app/js/folk.js`.

### Added (27 Dec): the website's people
- Ama and Efua step out of the film. Beside each picture of the app, or looking over the top of it on a phone, one of them acts out what it does, then rests.
- A painted shop opens its shutter with the visitor's own shop name on the signboard and its cloth on the awning, and the first customer walks in.

### Added (27 Dec): a short film on the website
- The website's app pictures show the new screens.
- One fridge, sold on credit: 24 seconds, drawn in code in Akontaa's colours. It is 15 KB, is fetched only as the reader gets near it, and plays only while it can be seen. It can be paused, and it waits on a still picture when a phone asks for less motion.

### Changed (27 Dec): every debt is a cloth on the loom
- A customer's cloth is woven only as far as they have paid. Bare threads are what they still owe, and a red thread marks late. The amounts and dates stand beside it in words and figures.
- Home shows the shop's loom, one strip for each customer who owes. A customer's page sets each payment beside its stretch of cloth. Stock is folded cloth on a shelf, and Insights shows what came in each week.
- Recording a payment weaves the cloth on, and the payment sheet shows what will be left while the amount is typed. When a sale is paid in full its finished cloth unrolls down the screen, once, and never holds up a tap.
- The cloth you tap travels to the customer's page and back. Phones set to reduce motion get the same screens, still.
- Settings has an ordinary gear, Report a problem has its own icon in place of WhatsApp's, and Appearance has a half-dark circle.

### Ready for Vercel (26 Dec)
- The testers' version can be put on Vercel, at a web address no other site shares. The addresses on GitHub Pages keep working, and the website and the app stay there.
- The testers' Privacy page names Vercel when it is opened from there.

### Added (26 Dec): the whole website moves
- Below the 3D, each part acts out what it says: Ama's notebook is written line by line with the doubtful amounts ringed in red, late payments climb to the top, the reminder types itself, the sum adds up, and the coin rolls in at the end.
- The coloured bands are laid over each other like pages, and the top bar marks where you are.
- It adds about 4 KB and no new pictures. Phones set to reduce motion get the complete, still page.

### Faster (26 Dec)
- The website shows the gold cedi and the cloth straight away, as a still picture, and swaps in the 3D once it is ready. The still also stays on phones that can't draw 3D.
- The lettering comes from our own site, in one small file, on the website and in the app. Nothing is fetched from Google any more, and the app opens without waiting for it.
- Pictures are about half the size, and the app fetches all its parts at once on the first visit.

### Changed (26 Dec): nothing that looks like a template
- One typeface, Archivo, on the app and the website. Nearly square corners, ruled lines in place of boxes, solid bars in place of frosted glass.
- Home shows the amount owed as a page of the account book, hemmed with the shop's own cloth. Late, due and collected are lines on it.
- The website is rebuilt in flat green, gold, brown and paper, with real pictures of the app and the full sum behind a safe price. The 3D cedi is solid gold.
- Every shop's and customer's cloth is now woven thread by thread, with stepped patterns and a hem.
- On the website you can type your shop's name and watch its cloth being woven, and check the price of something you sell with the app's own maths. The name stays in your browser and is waiting in the app when you open it.
- "Up next" shows on Customers only, because Home already lists who to chase first.
- Pages turn forward and back, and the amount owed rolls over when it changes.

### Fixed (26 Dec)
- In the shop health report on a phone, the late and owed amounts no longer run into each other.

### Security (26 Dec)
- The website runs only its own code, like the app already did.
- Only the pages visitors need are put online. Tests, database files and notes stay in the repository.
- New accounts can't use a password that is easy to guess, such as 12345678 or the person's own name.

### Added (26 Dec): privacy, terms and consent
- Privacy and Terms pages on the website and in the app (Settings → Terms), written once in `app/js/legal.js`. They name who runs Akontaa, the other companies a phone contacts, and people's rights under Act 843.
- Creating an account needs a clear "I agree", and the date of the terms is saved with it. The forms say what phone numbers are used for.
- The website shows Privacy, Terms and Contact links.

### Changed (26 Dec)
- Website claims that no longer matched the app, or had no source we could find, are corrected.
- Small text is easier to read, mostly in the light look, and sales on a customer's page read out fully in screen readers.
- The backup picture search asks only for pictures a business may use.
- Sample customers have numbers that no mobile phone in Ghana uses, so a test reminder can't reach a stranger.

### Added (25 Dec): sign-up, sign-in and syncing, for invited testers only
- A gold cedi coin welcomes a new shop. The shop's name goes round its rim, with a ring of cloth woven from that name.
- Everyone creates an account, with an email and password, then adds their shop, phone number and area. Forgotten passwords are reset by email.
- Work done without internet goes up later, Home says when everything is synced, and signing in on a new phone brings the whole book back.
- Two phones can sell from the same stock without internet and both sales count.
- Settings → Account shows the account and both copies, signs out lost phones, and can delete the account with everything in it.
- Testers use a separate version at /testers/, which keeps its records apart from the app. The app itself has not changed.

### Added (25 Dec): the online database, not connected to the app yet
- Tables for an online copy of each shop's book, with rules that keep every shop's records to itself, and tests that try to break in (`supabase/`, `tests/database/`).

### Added (25 Dec)
- Quantities: a sale can be for more than one, such as 3 bags of rice. Type the price of one; the total, the profit check, the payments and Stock follow. Sold-lately and reorder figures count every unit.
- Backup files can be tied shut with a password, so only someone who knows it can read them. Akontaa offers it at the first backup and in Settings → Backup. Files saved before still open.

### Changed (25 Dec)
- Report a problem goes to Akontaa's new email address, ragyamfi003@gmail.com.

### Fixed (25 Dec)
- Find online shows pictures again. They now come from Wikimedia Commons, because the service used before allows only 10 searches a day from one network; it stays as the backup. Pictures that can't load are taken away, with a message if none do.

### Security (24 Dec)
- A backup file made by someone else can no longer run code inside the app.
- Closing and opening Akontaa no longer resets the wait after 5 wrong PINs, and the wait grows: 30 seconds, 2 minutes, 15 minutes. It also covers changing the PIN and turning it off.
- The app only runs its own code and only connects to its own site, the fonts and the picture search.

### Fixed (24 Dec): getting the app solid
- After the PIN, you're back on the screen you left, with anything half typed still there, even if Back was pressed on the lock screen. If the phone closed Akontaa in the background, opening it within 30 minutes returns to the same screen, and a half-typed sale is kept for the day, at the same step.
- A very small amount can't be split into more payments than it has pesewas, which made a payment below 0.
- Tapping again while a page is closing no longer causes an error, and a phone unlocked the next morning shows the new day.
- Weekly and monthly payments each remember the number of payments and first date you chose when you switch between them.
- **Nothing recorded twice.** A double tap on Save sale, Record payment or Add item saves once.
- **Nothing half saved.** A sale with its customer, stock and payment is saved in one step, and so is restoring a backup. If the phone runs out of space, the old records stay and the app says it couldn't save.
- **Amounts are read properly.** "1 500", "GH₵1,500" and "12,50" work; before, "1 500" was saved as GH₵1. Text such as "12abc" is refused instead of guessed.
- **Stock counts.** Deleting a sale only returns what the sale took, and correcting a sale's item moves the stock too. Changing the item in a new sale also changes the cost and price that were filled in for it.
- **Who owes what.** A full payment that is later deleted or reduced shows as owed and is chased. Payments can't be dated in the future. Big amounts show their pesewas. Two customers can't share a name, and a sale from a customer's page always goes to that customer.
- **Backup and PIN.** Backup files no longer hold the PIN, and an old backup can't lock the owner out. Damaged records in a file are left out, with a warning. Any file can be picked, as some phones greyed out backups received on WhatsApp.
- **Sample shop.** Loading it can be undone, and loading it again no longer removes customers that real sales belong to. Sales that had lost their customer come back under "Unknown customer".
- **Opening.** Akontaa opens from the phone straight away, with or without data, instead of waiting for a slow network. New versions download whole, then switch, never in the middle of typing.
- **Coming back.** A half-typed sale survives the phone closing the app, the day changes when the app is left open overnight, the Back button closes an open box, and one damaged record or page no longer blanks the app.
- Editing a phone number no longer changes that customer's reminder language.

### Added (24 Dec)
- Total and change: a till on Insights. Tap items from Stock (or type a price) to add them up, enter what the customer gave, and see the change. It replaces the change calculator, and doesn't record a sale.

### Changed (24 Dec)
- New sale: tapping the empty Item box lists everything in Stock, and typing narrows the list. Best sellers come first and sold-out items last, small spelling mistakes still match, and an item that isn't in Stock can be added from there or just sold.
- New sale: the Customer box has the same kind of list: whoever bought last comes first, with how late they are and what they owe.
- Settings → Your shop has one Save button for your name, shop name and MoMo number.
- Voice note opens the customer's own WhatsApp chat, where the owner holds WhatsApp's microphone to record and send. It replaces recording inside the app.
- English reminders say "is due on" for a date still to come, and "was due on" only once it has passed.
- "Report a problem" opens an email to Akontaa support.
- Insights is shorter: the most used calculators have their own rows, and the budget split, supplier discount and cost of credit share "More calculators".

### Removed (24 Dec)
- The round Settings button at the top of Home. Settings is in the tab bar.
- Collection route, from the app and the website. The formula stays in `py/akonta/routes`, tested but unused.

### Added (23 Dec)
- Maths features: forecast, payer groups, bought together, collection route, credit rule, will a debt be paid off, weekly plan, credit cost, supplier discount, best price, break-even, budget split, reorder and giving change.
- Stock: every item with photo, cost, price and count. Sales take one off, low stock and prices below the profit target are flagged.
- Weekly or monthly instalments in New sale and the price check, with a default in Settings.
- Reminders: today's list, one tap each, in English, Twi, Ga, Ewe or Hausa; a reminder language for each customer; voice notes; money recovered after reminders.
- Edit a customer's details; edit or delete any sale or payment, with undo; a change history.
- Backup reminder on Home, sharing the backup file, a restore that shows what's in the file first, with undo.
- PIN lock, privacy page, "Report a problem", shop health report as a PDF, and a guided tour for new shop attendants.
- Settings as a list of groups, each with its own page; Appearance as a dark mode switch.

### Changed (23 Dec)
- Answers show the result and its key figures, without the step-by-step working.
- The app no longer links back to the website; the logo goes to the app's Home.
- The website's 3D drops the profit landscape, so phones scroll smoothly. All glows removed.
- Deletes and WhatsApp work inside embedded previews too.

### Changed (22 Dec, Apple Music-inspired look)
- New dark look led by artwork: every customer has generated album-style artwork; the customer page is an album page with payments as tracks; Customers is an artwork grid; Insights uses editorial tiles.
- "Up next" mini bar with the most urgent customer and one-tap Remind or Pay.
- Translucent tab bar and sidebar, Inter type with large titles, violet accent, smooth page transitions and light CSS 3D (artwork stack and tilt). Light look kept as an option in Settings.

### Changed (22 Dec, layout mix A + B)
- Home leads with today: money owed with late and due-this-week pills, four quick actions (New sale, Payment, Remind, Price check), then a "Today" list with Remind or Paid right on each row.
- Customer page has an album-style colour cover, Payments and Sales tabs, and Remind and Record payment always at the bottom.
- New sale is three short steps: who and what, the price (with the price check shown big), and how they pay.
- New quick price check that works without recording a sale.
- Computer screens: a side menu instead of the bottom bar, home and customer pages in two columns, pop-up windows in the middle of the screen, and everything scaled up on big monitors and TVs.

### Added (22 Dec, late afternoon)
- **The website** is now the front page (`index.html`), in the dark luxury look. Its hero is one 3D world told as you scroll: a glass ₵, then the phone with customer cards flying out (the late one glows red), then the profit landscape with the best price on its peak. It leans toward the mouse, renders only while on screen, is lighter on phones, keeps still for reduced motion, and shows a flat phone when WebGL is missing.
- The website's last button opens the app.
- The 3D now carries on down the whole page: the phone beside "The problem", the phone and cards beside the features, a low flight over the landscape for the maths, and the glass ₵ behind the last call. It dims under each section so the words stay easy to read.

### Added (22 Dec, evening)
- **The Akontaa app** at `/app/`, in the approved A + B look, with day and night modes:
  - Home: total owed with its 8-week trend, late, due this week, "Chase today" cards, and "For you" tiles.
  - Customers, and each customer's payment story, with "Record payment".
  - New sale with a live price check ("You'd make GH₵120 (8%)… try GH₵1,700"), "Why?" working, and the instalment plan.
  - WhatsApp reminders in friendly, firm, final or Twi tone, with a suggested tone.
  - Settings, backup to a file and restore, a sample shop, and delete everything.
  - Works offline and can be installed on the home screen.
- Maths: `finance.plans.instalment_plan`, `stock.pricing.lowest_safe_price` and `profit_check`, `routes.reminders.suggest_tone`, each with hand-worked tests.
- Parity tests that keep the phone's JavaScript maths identical to the Python, and ledger tests for balances and lateness.

### Changed
- Nkabom Labs (five separate maths tools) became **Akontaa**, one offline app for small businesses that sell on credit. Each maths course is now an engine inside it (22 Dec 2026).

### Added
- Product doc, system design with data model, and decision records for one product, offline-first storage and a free launch.
- Maths engine packages: `finance`, `solvers`, `forecast`, `routes`, `stock`.
- `finance`: simple interest with working steps and tests.
- Engine bridge: Python runs on the phone with Pyodide 314.0.8.
