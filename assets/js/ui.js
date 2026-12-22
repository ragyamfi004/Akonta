// Shared screen behaviour: highlights the current page and draws a Result.

const UNITS = { GHS: (x) => "GH₵" + num(x) };
export const num = (x) => Number(x).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const show = (x, unit) => (UNITS[unit] ? UNITS[unit](x) : num(x) + (unit ? " " + unit : ""));

// Fill a result card. The card holds .label, .answer, .stats, a "Show working" button and .steps
export function renderResult(card, r) {
  card.querySelector(".label").textContent = r.label;
  card.querySelector(".answer").textContent = show(r.answer, r.unit);
  const stats = card.querySelector(".stats");
  stats.replaceChildren(...Object.entries(r.stats).map(([name, value]) => {
    const d = document.createElement("div");
    const b = document.createElement("b");
    b.textContent = name.includes("%") ? value : num(value);
    const s = document.createElement("span");
    s.textContent = name;
    d.append(b, s);
    return d;
  }));
  const ol = card.querySelector(".steps ol");
  ol.replaceChildren(...r.steps.map((step) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.textContent = step;
    li.append(span);
    return li;
  }));
  card.querySelector(".answer").style.color = "";
  card.querySelector("[data-toggle-steps]").hidden = false;
  const empty = card.querySelector("[id$='-empty']");
  if (empty) empty.hidden = true;
  card.hidden = false;
}

// "Show working" buttons open and close the numbered steps under an answer
document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-toggle-steps]");
  if (!btn) return;
  const steps = document.getElementById(btn.dataset.toggleSteps);
  const open = steps.hidden;
  steps.hidden = !open;
  btn.textContent = open ? "Hide working" : "Show working";
  btn.setAttribute("aria-expanded", String(open));
});
