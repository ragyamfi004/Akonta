// Prints the JS maths results for the cases given on stdin, as JSON. Used by tests/test_parity.py.
import { instalmentPlan, lowestSafePrice, profitCheck } from "../../app/js/maths.js";
const cases = JSON.parse(await new Promise((ok) => { let s = ""; process.stdin.on("data", (d) => (s += d)); process.stdin.on("end", () => ok(s)); }));
const fns = { instalmentPlan, lowestSafePrice, profitCheck };
console.log(JSON.stringify(cases.map(([fn, args]) => { const r = fns[fn](args); return { answer: r.answer, stats: r.stats, table: r.table || null, steps: r.steps }; })));
