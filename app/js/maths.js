// The phone's copy of the Akontaa maths. It mirrors py/akonta exactly:
//   finance/plans.py   → instalmentPlan, addMonths, addWeeks
//   stock/pricing.py   → periodRate, waitingCost, cleanStep, lowestSafePrice, profitCheck
// tests/test_parity.py runs this file and the Python side by side, so the two can't drift.

// Round half up to the pesewa, like core/money.py
export const roundMoney = (x) => {
  const sign = x < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(x) * 100 + 1e-7) / 100;
};
const pesewas = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const cedis = (x) => { const r = roundMoney(x); return (r < 0 ? "−" : "") + "GH₵" + pesewas.format(Math.abs(r)); };
const pct0 = (x) => Math.round(x * 100) + "%";

export function addMonths(iso, months) {
  const [y, m, d] = iso.split("-").map(Number);
  const idx = m - 1 + months, year = y + Math.floor(idx / 12), month = (idx % 12 + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export const addWeeks = (iso, weeks) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + 7 * weeks); return d.toISOString().slice(0, 10); };

export function instalmentPlan({ price, deposit, count, firstDue, every = "month" }) {
  if (!(price > 0)) throw new Error("The price must be more than 0.");
  if (deposit < 0 || deposit > price) throw new Error("The deposit must be between 0 and the price.");
  if (!(count >= 1) || !Number.isInteger(count)) throw new Error("The number of payments must be a whole number, 1 or more.");
  if (every !== "month" && every !== "week") throw new Error("Payments are either monthly or weekly.");
  const left = roundMoney(price - deposit);
  const each = roundMoney(left / count);
  const last = roundMoney(left - each * (count - 1));
  const table = Array.from({ length: count }, (_, n) => ({ n: n + 1, due: every === "month" ? addMonths(firstDue, n) : addWeeks(firstDue, n), amount: n === count - 1 ? last : each }));
  const steps = [
    `Left to pay: price − deposit = ${cedis(price)} − ${cedis(deposit)} = ${cedis(left)}`,
    `Each payment: ${cedis(left)} ÷ ${count} = ${cedis(each)}`,
  ];
  if (last !== each) steps.push(`The last payment is ${cedis(last)} so the plan adds up to exactly ${cedis(left)}`);
  steps.push(`Due ${every}ly from ${table[0].due} to ${table[count - 1].due}`);
  return { answer: each, label: `Each ${every}ly payment`, steps, stats: { "Left to pay": left, Payments: count, "Last payment": last }, table };
}

function check(cost, deposit, count, yearlyRate) {
  if (!(cost > 0)) throw new Error("What you paid must be more than 0.");
  if (deposit < 0) throw new Error("The deposit can't be negative.");
  if (!(count >= 0) || !Number.isInteger(count)) throw new Error("The number of payments must be a whole number.");
  if (yearlyRate < 0) throw new Error("The yearly rate can't be negative.");
}

export function periodRate(yearlyRate, every = "month") {
  if (every !== "month" && every !== "week") throw new Error("Payments are either monthly or weekly.");
  return every === "month" ? yearlyRate / 12 : yearlyRate * 7 / 365;
}
const rateText = (yearlyRate, every) => (every === "month" ? `${pct0(yearlyRate)} ÷ 12` : `${pct0(yearlyRate)} × 7 ÷ 365`);

export function waitingCost(price, deposit, count, yearlyRate, every = "month") {
  const financed = Math.max(price - deposit, 0);
  const averagePeriods = count > 0 ? (count + 1) / 2 : 0;
  return financed * periodRate(yearlyRate, every) * averagePeriods;
}

export const cleanStep = (a) => (a < 100 ? 1 : a < 500 ? 5 : a < 1000 ? 10 : 50);

export function lowestSafePrice({ cost, targetMargin, deposit, count, yearlyRate = 0.12, every = "month" }) {
  check(cost, deposit, count, yearlyRate);
  if (targetMargin < 0) throw new Error("The profit target can't be negative.");
  const base = cost * (1 + targetMargin);
  const wait = waitingCost(base, deposit, count, yearlyRate, every);
  const raw = base + wait;
  const step = cleanStep(raw);
  const price = Math.ceil(Math.round(raw * 1e6) / 1e6 / step) * step;
  const months = (count + 1) / 2;
  return {
    answer: price, label: "Lowest safe price",
    steps: [
      `What you paid: ${cedis(cost)}`,
      `Your ${pct0(targetMargin)} profit target: + ${cedis(cost * targetMargin)}`,
      `Waiting ${count} ${every}${count !== 1 ? "s" : ""} for it: (${cedis(base)} − ${cedis(deposit)}) × ${rateText(yearlyRate, every)} × ${months} = + ${cedis(wait)}`,
      `Rounded up to the next GH₵${step}: ${cedis(raw)} → ${cedis(price)}`,
    ],
    stats: { "Profit target": roundMoney(cost * targetMargin), "Cost of waiting": roundMoney(wait), "Before rounding": roundMoney(raw) },
  };
}

export function profitCheck({ cost, price, deposit, count, yearlyRate = 0.12, every = "month" }) {
  check(cost, deposit, count, yearlyRate);
  if (!(price > 0)) throw new Error("The price must be more than 0.");
  const wait = waitingCost(price, deposit, count, yearlyRate, every);
  const profit = price - cost - wait;
  return {
    answer: roundMoney(profit), label: "Real profit",
    steps: [
      `Price − what you paid = ${cedis(price)} − ${cedis(cost)} = ${cedis(price - cost)}`,
      `Cost of waiting: (${cedis(price)} − ${cedis(deposit)}) × ${rateText(yearlyRate, every)} × ${(count + 1) / 2} = ${cedis(wait)}`,
      `Real profit: ${cedis(price - cost)} − ${cedis(wait)} = ${cedis(profit)}, which is ${(profit / cost * 100).toFixed(1)}% of what you paid`,
    ],
    stats: { "Margin (%)": Math.round(profit / cost * 10000) / 100, "Cost of waiting": roundMoney(wait) },
  };
}
