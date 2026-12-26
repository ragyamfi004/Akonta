// Where we are in the 3D story, 0 to 1, by how far through the tall hero the page has scrolled. Used by the words and by the 3D.
const smooth = (t) => t * t * (3 - 2 * t);
// scroll progress 0..1 -> position between beats 0..1, holding still for a while on each beat
function beatPos(p) {
  const hold = 0.25;
  if (p < hold) return 0;
  if (p < 1 - hold) return smooth((p - hold) / (1 - 2 * hold));
  return 1;
}
// The hero's height is measured once (and again on resize), not on every frame: reading layout each frame was slow.
export function scrollBeat() {
  const hero = document.getElementById("top"); let span = 0;
  const measure = () => { span = hero.offsetHeight - innerHeight; };
  measure(); addEventListener("resize", measure); new ResizeObserver(measure).observe(document.body);
  return () => beatPos(span > 0 ? Math.min(1, Math.max(0, scrollY / span)) : 0);
}
