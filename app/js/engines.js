// The phone's copy of the newer Akontaa engines. Each function mirrors the Python line by line:
//   finance/credit.py     → weeklyPlan, creditCost, supplierDiscount          (MATH 363)
//   routes/logic.py       → creditRule, bestRoute, giveChange                  (MATH 359)
//   solvers/analysis.py   → breakEvenSales, willItClear                       (MATH 353)
//   stock/optimise.py     → bestPrice, budgetSplit, reorderPlan               (MATH 355)
//   forecast/patterns.py  → salesForecast, payerGroups, boughtTogether        (MATH 351)
// tests/test_engines_parity.py runs both on the same inputs and fails if any answer, figure,
// table row or working step differs.
import { roundMoney, cedis, cleanStep, waitingCost } from "./maths.js";

export const roundTo = (x, p = 0) => { const s = x < 0 ? -1 : 1, k = 10 ** p; return s * Math.round(Math.abs(x) * k + 1e-7) / k; };
const figures = {};
export const fmt = (x, p = 0) => (figures[p] ||= new Intl.NumberFormat("en-GB", { minimumFractionDigits: p, maximumFractionDigits: p })).format(roundTo(x, p));
const pct = (r, p = 1) => fmt(r * 100, p) + "%";
const r6 = (x) => Math.round(x * 1e6) / 1e6;
const plural = (n, word) => `${word}${n !== 1 ? "s" : ""}`;
const sum = (a) => a.reduce((s, x) => s + x, 0);
const isoPlus = (iso, days) => { const d = new Date(Date.parse(iso + "T00:00:00Z") + days * 864e5); return d.toISOString().slice(0, 10); };
const fail = (msg) => { throw new Error(msg); };

// ---------- MATH 363 ----------
export function weeklyPlan({ balance, weeks, firstDue }) {
  if (!(balance > 0)) fail("The balance must be more than 0.");
  if (!(weeks >= 1) || !Number.isInteger(weeks)) fail("The number of weeks must be a whole number, 1 or more.");
  balance = roundMoney(balance);
  const exact = balance / weeks;
  let each = Math.ceil(r6(exact)), last = roundMoney(balance - each * (weeks - 1));
  const whole = last > 0;
  if (!whole) { each = roundMoney(exact); last = roundMoney(balance - each * (weeks - 1)); }
  const table = Array.from({ length: weeks }, (_, n) => ({ n: n + 1, due: isoPlus(firstDue, 7 * n), amount: n === weeks - 1 ? last : each }));
  const steps = [`Each week: ${cedis(balance)} ÷ ${weeks} = ${cedis(exact)}`];
  if (whole && each !== roundMoney(exact)) steps.push(`Rounded up to whole cedis so it's easy to pay: ${cedis(each)}`);
  if (last !== each) steps.push(`The last week is ${cedis(last)} so the plan adds up to exactly ${cedis(balance)}`);
  steps.push(`Due every 7 days from ${table[0].due} to ${table[weeks - 1].due}`);
  return { answer: each, label: "Each weekly payment", unit: "GHS", steps, stats: { Balance: balance, Weeks: weeks, "Last payment": last }, table };
}

export function creditCost({ amount, days, yearlyRate }) {
  if (!(amount > 0)) fail("The amount must be more than 0.");
  if (!(days > 0)) fail("The number of days must be more than 0.");
  if (!(yearlyRate > 0)) fail("The yearly rate must be more than 0.");
  const cost = amount * yearlyRate * days / 365, perDay = amount * yearlyRate / 365, share = cost / amount;
  return {
    answer: roundMoney(cost), label: `Cost of waiting ${days} days`, unit: "GHS",
    steps: [
      `Cost of waiting: I = P × r × t = ${cedis(amount)} × ${pct(yearlyRate)} × ${days} ÷ 365 = ${cedis(cost)}`,
      `That is ${cedis(perDay)} for every day you wait`,
      `So waiting ${days} days quietly takes ${pct(share, 2)} off the sale. Add ${cedis(cost)} to the price to cover it`,
    ],
    stats: { "Per day": roundMoney(perDay), "Share of the sale (%)": roundTo(share * 100, 2) }, table: null,
  };
}

export function supplierDiscount({ price, discountRate, discountDays, creditDays, yearlyRate }) {
  if (!(price > 0)) fail("The supplier's price must be more than 0.");
  if (!(discountRate > 0 && discountRate < 1)) fail("The discount must be between 0% and 100%.");
  if (!(discountDays >= 0) || !(creditDays > discountDays)) fail("The full-price deadline must be later than the discount deadline.");
  if (!(yearlyRate >= 0)) fail("The yearly rate can't be negative.");
  const gap = creditDays - discountDays, payNow = price * (1 - discountRate), saving = price * discountRate;
  const lost = payNow * yearlyRate * gap / 365, gain = saving - lost, implied = discountRate / (1 - discountRate) * 365 / gap, take = gain > 0;
  return {
    answer: roundMoney(gain), label: take ? "Take the discount" : "Pay later", unit: "GHS",
    steps: [
      `Pay early: ${cedis(price)} − ${pct(discountRate)} = ${cedis(payNow)}, saving ${cedis(saving)}`,
      `But the money leaves ${gap} days sooner. It could have earned ${cedis(payNow)} × ${pct(yearlyRate)} × ${gap} ÷ 365 = ${cedis(lost)}`,
      `Gain from paying early: ${cedis(saving)} − ${cedis(lost)} = ${cedis(gain)}`,
      `The discount is worth ${pct(implied)} a year, against ${pct(yearlyRate)} for your money, so ` + (take ? "take the discount." : "pay later at full price."),
    ],
    stats: { "Discount as a yearly rate (%)": roundTo(implied * 100, 1), Saving: roundMoney(saving), "What the money could earn": roundMoney(lost) }, table: null,
  };
}

// ---------- MATH 359 ----------
export function creditRule({ owed, daysLate, timesLate, limit, lateDays }) {
  if (!(limit > 0) || !(lateDays > 0)) fail("The credit limit and the late-days rule must be more than 0.");
  const p = owed > limit, q = daysLate >= lateDays, r = timesLate >= 3;
  const stop = (p && q) || r, careful = !stop && (p || q), t = (b) => (b ? "true" : "false");
  const steps = [
    `p: owes more than ${cedis(limit)}? ${cedis(owed)} → ${t(p)}`,
    `q: a payment is ${lateDays}+ days late? ${daysLate} days → ${t(q)}`,
    `r: 3 or more payments came late before? ${timesLate} → ${t(r)}`,
    `Stop credit if (p AND q) OR r: (${t(p)} AND ${t(q)}) OR ${t(r)} = ${t(stop)}`,
  ];
  if (!stop) steps.push(`Be careful if p OR q: ${t(p)} OR ${t(q)} = ${t(careful)}`);
  const level = stop ? 2 : careful ? 1 : 0;
  return { answer: level, label: ["Credit is fine", "Be careful with more credit", "No more credit for now"][level], unit: "", steps, stats: { p: +p, q: +q, r: +r }, table: null };
}

export const pairKey = (a, b) => [a, b].sort().join("|");
// every order of the items, in the same order Python's itertools.permutations gives them
function* permutations(items) {
  if (items.length <= 1) { yield items.slice(); return; }
  for (let i = 0; i < items.length; i++) for (const rest of permutations([...items.slice(0, i), ...items.slice(i + 1)])) yield [items[i], ...rest];
}

export function bestRoute({ areas, minutes, start = "Shop" }) {
  areas = [...new Set(areas.map((a) => a.trim()).filter(Boolean))].sort();
  if (!areas.length) fail("Pick at least one area to visit.");
  if (areas.length > 8) fail("Pick 8 areas or fewer for one trip.");
  const leg = (a, b) => { const m = minutes[pairKey(a, b)]; if (m == null || m < 0 || Number.isNaN(m)) fail(`How many minutes from ${a} to ${b}?`); return +m; };
  const total = (order) => { const s = [start, ...order, start]; let t = 0; for (let i = 0; i < s.length - 1; i++) t += leg(s[i], s[i + 1]); return t; };
  let best = null, bestTotal = null, tried = 0, worst = -Infinity;
  for (const order of permutations(areas)) {
    tried++;
    const t = total(order);
    if (bestTotal === null || t < bestTotal - 1e-9) { best = order; bestTotal = t; }
    worst = Math.max(worst, t);
  }
  const listed = total(areas), stops = [start, ...best, start];
  const table = stops.slice(0, -1).map((s, i) => ({ from: s, to: stops[i + 1], minutes: leg(s, stops[i + 1]) }));
  return {
    answer: bestTotal, label: "Minutes for the whole trip", unit: "min",
    steps: [
      `${areas.length} ${plural(areas.length, "area")} can be visited in ${tried} different orders`,
      `Each order was timed from ${start} and back, using your travel minutes`,
      `Shortest: ${stops.join(" → ")} = ${fmt(bestTotal)} minutes`,
      `Longest order would take ${fmt(worst)} minutes; you save ${fmt(worst - bestTotal)}`,
    ],
    stats: { "Orders checked": tried, "Alphabetical order": listed, "Longest order": worst }, table,
  };
}

export const DENOMINATIONS = [20000, 10000, 5000, 2000, 1000, 500, 200, 100, 50, 20, 10, 5, 1];
const pieceName = (p) => (p >= 100 ? `GH₵${Math.floor(p / 100)}` : `${p}p`);
export function giveChange({ price, paid }) {
  if (!(price >= 0) || !(paid > 0)) fail("Enter the price and the amount paid.");
  if (paid < price - 0.004) fail(`They paid ${cedis(paid)}, which is less than ${cedis(price)}.`);
  const change = roundMoney(paid - price);
  let left = Math.round(change * 100);
  const table = [], steps = [`Change: ${cedis(paid)} − ${cedis(price)} = ${cedis(change)}`];
  for (const d of DENOMINATIONS) {
    const n = Math.floor(left / d);
    if (n) { table.push({ piece: pieceName(d), count: n }); steps.push(`${n} × ${pieceName(d)} = ${cedis(n * d / 100)}, leaving ${cedis((left - n * d) / 100)}`); left -= n * d; }
  }
  if (!table.length) steps.push("No change needed");
  return { answer: sum(table.map((r) => r.count)), label: "Notes and coins", unit: "", steps, stats: { Change: change }, table };
}

// ---------- MATH 353 ----------
export function breakEvenSales({ fixedCosts, avgPrice, avgCost, creditShare, avgMonths, yearlyRate }) {
  if (!(fixedCosts > 0)) fail("Your monthly costs must be more than 0.");
  if (!(avgPrice > 0) || !(avgCost > 0)) fail("Enter your usual price and cost.");
  if (!(creditShare >= 0 && creditShare <= 1)) fail("The share sold on credit must be between 0% and 100%.");
  const wait = creditShare * waitingCost(avgPrice, 0, avgMonths, yearlyRate), m = avgPrice - avgCost - wait;
  if (!(m > 0)) fail("Each sale loses money after the cost of waiting, so no number of sales breaks even.");
  const enough = (n) => n * m >= fixedCosts - 1e-9;
  const steps = [`Profit per sale: ${cedis(avgPrice)} − ${cedis(avgCost)} − ${cedis(wait)} waiting = ${cedis(m)}`];
  let lo = 0, hi = 1;
  while (!enough(hi)) { lo = hi; hi *= 2; }
  steps.push(`Start: ${lo} sales is too few, ${hi} sales is enough`);
  const table = [];
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2), ok = enough(mid);
    table.push({ try: mid, profit: roundMoney(mid * m), enough: ok });
    steps.push(`Try ${mid}: ${cedis(mid * m)} → ${ok ? "enough" : "too few"}, so the answer is between ${ok ? lo : mid} and ${ok ? mid : hi}`);
    if (ok) hi = mid; else lo = mid;
  }
  steps.push(`The interval closed: ${hi} sales a month cover ${cedis(fixedCosts)}`);
  return { answer: hi, label: "Sales a month to break even", unit: "", steps, stats: { "Profit per sale": roundMoney(m), "Cost of waiting per sale": roundMoney(wait), Steps: table.length }, table };
}

export function willItClear({ balance, payments }) {
  if (!(balance > 0)) fail("Nothing is owed.");
  const pays = payments.filter((p) => p > 0);
  if (pays.length < 2) fail("Not enough payments yet: needs at least 2.");
  const recent = pays.slice(-5), ratios = recent.slice(1).map((p, i) => p / recent[i]);
  const q = roundTo(sum(ratios) / ratios.length, 3), a = pays[pays.length - 1];
  const steps = [`Last payments: ${recent.map(cedis).join(", ")}`, `Each payment is on average ${fmt(q, 3)} × the one before`];
  if (q >= 0.98) {
    let n = 0, total = 0;
    while (total < balance - 0.004) { n++; total += a; }
    steps.push(`Steady payments of ${cedis(a)}: ${cedis(balance)} ÷ ${cedis(a)} → ${n} more ${plural(n, "payment")}`);
    return { answer: n, label: "More payments to clear", unit: "", steps, stats: { "Ratio q": q, "Never clears": 0, "Most that will come": roundMoney(a * n) }, table: null };
  }
  const limit = a * q / (1 - q);
  steps.push(`Shrinking payments: all future ones add up to at most ${cedis(a)} × ${fmt(q, 3)} ÷ (1 − ${fmt(q, 3)}) = ${cedis(limit)}`);
  if (limit < balance - 0.004) {
    steps.push(`That is less than the ${cedis(balance)} owed, so at this rate ${cedis(balance - limit)} would never be paid`);
    return { answer: 0, label: "Never clears at this rate", unit: "", steps, stats: { "Ratio q": q, "Never clears": 1, "Most that will come": roundMoney(limit) }, table: null };
  }
  let n = 0, total = 0, next = a;
  while (total < balance - 0.004 && n < 600) { n++; next *= q; total += next; }
  steps.push(`Enough to cover ${cedis(balance)}, adding them up it takes ${n} more ${plural(n, "payment")}`);
  return { answer: n, label: "More payments to clear", unit: "", steps, stats: { "Ratio q": q, "Never clears": 0, "Most that will come": roundMoney(limit) }, table: null };
}

// ---------- MATH 355 ----------
export function bestPrice({ cost, price1, qty1, price2, qty2 }) {
  if (!(cost > 0)) fail("What you paid must be more than 0.");
  if (!(price1 > 0) || !(price2 > 0) || !(qty1 >= 0) || !(qty2 >= 0)) fail("Enter two prices and how many you sold at each.");
  if (price1 === price2) fail("Use two different prices.");
  const [[p1, q1], [p2, q2]] = [[price1, qty1], [price2, qty2]].sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  if (q2 >= q1) fail("At the higher price you sold as many or more, so there's no top to find. Try a higher price.");
  const b = (q1 - q2) / (p2 - p1), a = q1 + b * p1, raw = (a + b * cost) / (2 * b);
  if (!(raw > cost)) fail("Even the best price is below what you paid. Look for a cheaper supplier.");
  const step = cleanStep(raw), price = roundTo(raw / step) * step, qty = Math.max(a - b * price, 0), profit = (price - cost) * qty;
  const now = Math.max((p1 - cost) * q1, (p2 - cost) * q2);
  return {
    answer: price, label: "Best price", unit: "GHS",
    steps: [
      `Sales fall by ${fmt(b, 3)} a week for each extra cedi: q = ${fmt(a, 2)} − ${fmt(b, 3)}·p`,
      `Weekly profit P(p) = (p − ${fmt(cost, 2)})(${fmt(a, 2)} − ${fmt(b, 3)}·p)`,
      `P'(p) = 0 when p = (${fmt(a, 2)} + ${fmt(b, 3)} × ${fmt(cost, 2)}) ÷ (2 × ${fmt(b, 3)}) = ${cedis(raw)}`,
      `P''(p) = −2 × ${fmt(b, 3)} is negative, so this is the top of the hill`,
      `Rounded to the nearest GH₵${step}: ${cedis(price)}, selling about ${fmt(qty, 1)} a week for ${cedis(profit)} profit`,
    ],
    stats: { "Sales a week": roundTo(qty, 1), "Profit a week": roundMoney(profit), "Best of your two tries": roundMoney(now) }, table: null,
  };
}

export function budgetSplit({ budget, items }) {
  if (!(budget > 0)) fail("The budget must be more than 0.");
  const rows = [];
  for (const it of items) {
    const name = String(it.name ?? "").trim(), cost = +it.cost || 0, price = +it.price || 0, most = Math.trunc(+it.most || 0);
    if (!name || cost <= 0 || price <= 0 || most <= 0) continue;
    rows.push({ name, cost, price, most, rate: (price - cost) / cost });
  }
  if (!rows.length) fail("Add at least one product with its cost, price and how many you could sell.");
  rows.sort((x, y) => y.rate - x.rate || (x.name < y.name ? -1 : x.name > y.name ? 1 : 0));
  let left = budget;
  const table = [], steps = ["Best return per cedi first: " + rows.map((r) => `${r.name} ${fmt(r.rate * 100, 0)}%`).join(", ")];
  for (const r of rows) {
    if (r.rate <= 0) { steps.push(`Skip ${r.name}: it makes no profit`); continue; }
    const n = Math.min(r.most, Math.floor(r6(left / r.cost)));
    if (n <= 0) continue;
    const spend = n * r.cost; left -= spend;
    table.push({ name: r.name, units: n, spend: roundMoney(spend), profit: roundMoney(n * (r.price - r.cost)) });
    steps.push(`${r.name}: ${n} × ${cedis(r.cost)} = ${cedis(spend)}, ${cedis(left)} left`);
  }
  const profit = sum(table.map((t) => t.profit));
  steps.push(`Expected profit when it all sells: ${cedis(profit)}`);
  return { answer: roundMoney(profit), label: "Expected profit", unit: "GHS", steps, stats: { Spent: roundMoney(budget - left), "Left over": roundMoney(left) }, table };
}

export function reorderPlan({ weeklyUnits, unitCost, tripCost, yearlyRate, leadDays }) {
  if (!(weeklyUnits > 0) || !(unitCost > 0) || !(tripCost > 0)) fail("Enter weekly sales, the cost of one unit and the cost of one restock trip.");
  if (!(yearlyRate > 0)) fail("The yearly rate must be more than 0.");
  if (!(leadDays >= 0)) fail("Days to arrive can't be negative.");
  const d = weeklyUnits * 52, h = unitCost * yearlyRate, raw = Math.sqrt(2 * d * tripCost / h);
  const q = Math.max(1, roundTo(raw)), point = Math.ceil(r6(weeklyUnits / 7 * leadDays * 1.5)), weeks = q / weeklyUnits;
  const yearly = d / q * tripCost + q / 2 * h;
  return {
    answer: q, label: "Order this many each time", unit: "",
    steps: [
      `Yearly sales D = ${fmt(weeklyUnits, 1)} × 52 = ${fmt(d)}; keeping one a year H = ${cedis(unitCost)} × ${fmt(yearlyRate * 100, 1)}% = ${cedis(h)}`,
      `C(Q) = (D ÷ Q) × ${cedis(tripCost)} + (Q ÷ 2) × ${cedis(h)}`,
      `C'(Q) = 0 when Q = √(2 × ${fmt(d)} × ${fmt(tripCost, 2)} ÷ ${fmt(h, 2)}) = ${fmt(raw, 1)}`,
      `Order ${q} at a time, about every ${fmt(weeks, 1)} weeks`,
      `Reorder when you have ${point} left: ${fmt(weeklyUnits / 7, 2)} a day × ${leadDays} days to arrive, plus half for safety`,
    ],
    stats: { "Reorder at": point, "Weeks between orders": roundTo(weeks, 1), "Yearly restock cost": roundMoney(yearly) }, table: null,
  };
}

// ---------- MATH 351 ----------
export const MIN_WEEKS = 4;
export function salesForecast({ weekly }) {
  const n = weekly.length;
  if (n < MIN_WEEKS || weekly.filter((y) => y > 0).length < 3) fail(`Not enough data yet: needs ${MIN_WEEKS} weeks of sales with at least 3 busy weeks.`);
  const ts = weekly.map((_, i) => i + 1);
  const st = sum(ts), stt = sum(ts.map((t) => t * t)), sy = sum(weekly), sty = sum(ts.map((t, i) => t * weekly[i]));
  const det = n * stt - st * st, alpha = (sy * stt - st * sty) / det, beta = (n * sty - st * sy) / det;
  const miss = Math.sqrt(sum(weekly.map((y, i) => (y - (alpha + beta * ts[i])) ** 2)) / n), next = Math.max(alpha + beta * (n + 1), 0);
  return {
    answer: roundMoney(next), label: "Likely sales next week", unit: "GHS",
    steps: [
      `${n} weeks of sales, oldest first: ${weekly.map((y) => fmt(y)).join(", ")}`,
      `Normal equations: [${n} ${st}; ${st} ${stt}]·[α β] = [${fmt(sy, 2)} ${fmt(sty, 2)}]`,
      `Solved: α = ${fmt(alpha, 2)}, β = ${fmt(beta, 2)} (sales change by ${cedis(beta)} a week)`,
      `Next week: ${fmt(alpha, 2)} ${beta < 0 ? "−" : "+"} ${fmt(Math.abs(beta), 2)} × ${n + 1} = ${cedis(next)}, give or take ${cedis(miss)}`,
    ],
    stats: { "Change a week": roundMoney(beta), "Give or take": roundMoney(miss) }, table: null,
  };
}

export const GROUPS = ["Steady", "Slow", "Risky"];
const START = [[1, 0], [0.5, 0.25], [0, 0.75]];
export function payerGroups({ people }) {
  const pts = people.map((p) => [p.name, +p.on_time, Math.min(+p.days_late, 60) / 60]);
  if (pts.length < 3) fail("Not enough data yet: needs 3 customers with payments that have fallen due.");
  let centres = START.map((c) => c.slice()), assign = [], rounds = 0;
  const same = (a, b) => a.length === b.length && a.every((x, i) => (Array.isArray(x) ? x[0] === b[i][0] && x[1] === b[i][1] : x === b[i]));
  for (rounds = 1; rounds <= 20; rounds++) {
    const next = pts.map(([, x, y]) => { const d = centres.map(([cx, cy]) => (x - cx) ** 2 + (y - cy) ** 2); return d.indexOf(Math.min(...d)); });
    const moved = [0, 1, 2].map((k) => {
      const mine = pts.filter((_, i) => next[i] === k);
      return mine.length ? [sum(mine.map((m) => m[1])) / mine.length, sum(mine.map((m) => m[2])) / mine.length] : centres[k];
    });
    if (same(next, assign) && same(moved, centres)) break;
    assign = next; centres = moved;
  }
  if (rounds > 20) rounds = 20;
  const table = pts.map(([name, x, y], i) => ({ name, group: GROUPS[assign[i]], on_time: roundTo(x * 100), days_late: roundTo(y * 60, 1) }))
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const counts = Object.fromEntries(GROUPS.map((g) => [g, table.filter((r) => r.group === g).length]));
  const steps = [
    "Each customer is a point: (share paid on time, average days late)",
    "Start with three centres: steady (100%, 0 days), slow (50%, 15 days), risky (0%, 45 days)",
    `Assign everyone to the nearest centre, move each centre to its group's average, repeat: settled after ${rounds} ${plural(rounds, "round")}`,
    ...GROUPS.map((g, k) => `${g}: ${counts[g]} ${plural(counts[g], "customer")}` + (counts[g] ? `, centre ${fmt(centres[k][0] * 100)}% on time, ${fmt(centres[k][1] * 60, 1)} days late` : "")),
  ];
  return { answer: counts.Risky, label: "Risky payers", unit: "", steps, stats: counts, table };
}

export function boughtTogether({ baskets }) {
  const names = {}, rows = [];
  for (const items of Object.values(baskets)) {
    const seen = [];
    for (const it of items) { const k = it.trim().toLowerCase(); if (k && !seen.includes(k)) { seen.push(k); if (!(k in names)) names[k] = it.trim(); } }
    rows.push(seen);
  }
  const cols = Object.keys(names).sort();
  if (rows.filter((r) => r.length >= 2).length < 2) fail("Not enough data yet: needs 2 customers who each bought 2 or more different items.");
  const m = rows.map((r) => cols.map((k) => (r.includes(k) ? 1 : 0)));
  const pairs = [];
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
    const c = sum(m.map((row) => row[i] * row[j]));
    if (c >= 2) pairs.push({ a: names[cols[i]], b: names[cols[j]], customers: c });
  }
  const lo = (s) => s.toLowerCase(), cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  pairs.sort((p, q) => q.customers - p.customers || cmp(lo(p.a), lo(q.a)) || cmp(lo(p.b), lo(q.b)));
  return {
    answer: pairs.length, label: "Pairs to offer together", unit: "",
    steps: [
      `M: ${rows.length} customers × ${cols.length} items, 1 where a customer bought the item`,
      "C = MᵀM: each entry counts the customers who bought both items",
      `${pairs.length} ${plural(pairs.length, "pair")} bought together by 2 or more customers`,
      ...pairs.slice(0, 5).map((p) => `${p.a} + ${p.b}: ${p.customers} customers`),
    ],
    stats: { Customers: rows.length, Items: cols.length }, table: pairs,
  };
}
