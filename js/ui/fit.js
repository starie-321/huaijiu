// Auto-fit: shrink a panel's contents (CSS zoom on an inner wrapper) so the whole panel fits between
// its top edge and the bottom of the window — no scrollbars, no manual zooming. Refits on resize.
const watched = new Map(); // el -> bottom margin in px
const MIN = 0.5;

export function fit(el, bottom = watched.get(el) ?? 14) {
  watched.set(el, bottom);
  if (el.hidden) return 1;
  let inner = el.firstElementChild;
  if (!inner || !inner.classList.contains("fit-inner") || el.children.length > 1) {
    inner = document.createElement("div");
    inner.className = "fit-inner";
    inner.append(...el.childNodes);
    el.append(inner);
  }
  inner.style.zoom = "";
  const cs = getComputedStyle(el);
  const chrome = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + parseFloat(cs.borderTopWidth) + parseFloat(cs.borderBottomWidth);
  const avail = innerHeight - el.getBoundingClientRect().top - bottom - chrome;
  let z = 1;
  for (let i = 0; i < 3; i++) { // zoom changes wrapping, so settle in a couple of passes
    const h = inner.getBoundingClientRect().height;
    if (h <= avail + 0.5) break;
    z = Math.max(MIN, z * (avail / h));
    inner.style.zoom = String(z);
  }
  el.dataset.zoom = z.toFixed(2);
  return z;
}
export function refitAll() { for (const el of watched.keys()) if (el.isConnected) fit(el); }
let raf = 0;
addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(refitAll); });
