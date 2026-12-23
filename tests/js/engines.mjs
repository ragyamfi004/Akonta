// Prints the phone engines' results for the cases given on stdin, as JSON. Used by tests/test_engines_parity.py.
import * as E from "../../app/js/engines.js";
const cases = JSON.parse(await new Promise((ok) => { let s = ""; process.stdin.on("data", (d) => (s += d)); process.stdin.on("end", () => ok(s)); }));
console.log(JSON.stringify(cases.map(([fn, args]) => {
  try { const r = E[fn](args); return { answer: r.answer, label: r.label, unit: r.unit, stats: r.stats, table: r.table ?? null, steps: r.steps }; }
  catch (e) { return { error: e.message }; }
})));
