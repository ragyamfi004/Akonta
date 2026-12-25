// Which Akonta this is. The testers' version is the same app under /testers/ (the deploy makes that copy), with accounts switched on.
// Both live on one web address, so everything it keeps on the phone has its own name and never mixes with a real shop's book.
export const TESTERS = /\/testers\//.test(globalThis.location?.pathname || "");
export const named = (key) => (TESTERS ? `${key}-testers` : key);
