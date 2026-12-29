// Which Akontaa this is. The testers' version is the same app under /testers/ (the deploy makes that copy), with accounts switched on.
// Both live on one web address, so everything it keeps on the phone has its own name and never mixes with a real shop's book.
export const TESTERS = /\/testers\//.test(globalThis.location?.pathname || "");
// The company whose computers hand this copy of Akontaa to the phone, named on the Privacy page
export const HOST = /\.vercel\.app$/.test(globalThis.location?.hostname || "") ? "Vercel" : "GitHub";
// Accounts for every shop, in the normal app too. Turning this on is the launch: docs/ROADMAP.md lists what must be done first.
export const OPEN = false;
// Signing up with a phone number. Turn it on only when text messages work (docs/ARCHITECTURE.md lists the steps), and in the same
// release change the dates in legal.js, because the privacy page then names the company that sends the texts.
export const PHONES = false;
export const named = (key) => (TESTERS ? `${key}-testers` : key);
