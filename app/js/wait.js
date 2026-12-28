// What a real wait looks like: a shuttle carrying a strip of Akontaa's cloth along whatever is busy.
// It never adds time. A job that ends within a quarter of a second shows nothing at all.
export const SOON = 250;

// `el` is busy from now until the function this returns is called. The strip waits while a question covers `el`,
// because then it is the person who is being waited for.
export function working(el, after = SOON) {
  if (!el?.classList) return () => {};
  let timer;
  const show = () => {
    const top = [...document.querySelectorAll("dialog[open]")].pop();
    if (top && !top.contains(el)) { timer = setTimeout(show, after); return; }
    el.classList.add("busyline"); el.setAttribute("aria-busy", "true");
  };
  timer = setTimeout(show, after);
  return () => { clearTimeout(timer); el.classList.remove("busyline"); el.removeAttribute("aria-busy"); };
}

// the bigger one, for a place that is still empty: a small loom that keeps weaving. Always with words beside it
export const LOOM = `<div class="wv" aria-hidden="true"><i></i><b></b></div>`;
