# 5. Offline first, records stay on the owner's phone

- **Status:** Accepted, changed by [0007](0007-online-copy-on-supabase.md): the phone is still the main copy, and accounts add an online one
- **Date:** 22 December 2026

## Context

Shop owners often have no data or a weak signal. Akontaa stores names, phone numbers and amounts owed, which is personal data under Ghana's Data Protection Act 2012 (Act 843). Anyone who stores it as a data controller must register with the Data Protection Commission, and we are not ready to do that yet.

## Decision

- Everything works with no internet after the first visit: a service worker caches the app and its maths.
- Records are saved in the browser's own storage (IndexedDB) on the owner's phone. Nothing is sent to a server we run.
- Backup is a file the owner exports and keeps, for example on WhatsApp or Google Drive.

## Consequences

- No server, no hosting bill, and no customer data in our hands.
- If the owner clears the browser or loses the phone without a backup, the records are gone. The app reminds them to back up weekly.
- Syncing across phones and staff accounts need a server. They are paid features for later, and they come after registering with the Data Protection Commission.
