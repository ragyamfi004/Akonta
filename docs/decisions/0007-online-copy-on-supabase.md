# 7. An online copy on Supabase, phone first

- **Status:** Accepted
- **Date:** 25 December 2026
- **Changes:** [0005](0005-offline-first.md), which kept records only on the phone

## Context

A lost phone means a lost debt book, and an owner with two phones can't see the same records on both. MongoDB and Firebase were considered. Akontaa's records are linked (a payment belongs to a sale, a sale to a customer), which suits PostgreSQL.

## Decision

- Robert chose Supabase: PostgreSQL with sign-in and rules for each row built in.
- The phone stays the main copy. Changes wait on the phone and go online when there is internet.
- Everyone has an account (Robert, 25 December, replacing an earlier plan to make it optional). The first sign-in needs internet; after that the app works offline.
- Each record carries its shop. The database, not the app, refuses anyone who isn't in that shop.
- Stock goes online as changes (+20, -1), not as a final count, so two phones selling offline both count.
- History and stock changes can be added but never rewritten.
- The PIN and the backup password never leave the phone.

## Consequences

- Only made-up shops go online until Akontaa is registered with the Data Protection Commission.
- Whoever runs the Supabase account can read every shop's records, so the privacy page must say so and that account needs two-step login.
- The free plan has no automatic backups and pauses after a week without use, so the paid plan starts with the first real shop. Until then, and after it too, a private repository makes a locked nightly copy (since 28 December 2026).
