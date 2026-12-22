// Kopitiam lingo cheat-sheet: L or the HUD button toggles it; shown automatically on days 1-3.
import { on } from "../bus.js";
import { fit } from "./fit.js";

const el = document.createElement("aside");
el.id = "cheat";
el.className = "panel";
el.hidden = true;
el.setAttribute("aria-label", "Kopitiam lingo cheat-sheet");
const row = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
el.innerHTML = `<div class="cheat-head"><h3>Kopitiam lingo</h3><button class="icon-btn" id="cheat-close" aria-label="Close cheat-sheet">✕</button></div>
  <section><h4>Drink</h4><dl>${row("Kopi", "coffee")}${row("Teh", "tea")}${row("Milo", "chocolate malt")}${row("Yuan Yang", "half kopi, half teh")}</dl></section>
  <section><h4>Milk</h4><dl>${row("(plain)", "condensed milk")}${row("-C", "evaporated milk")}${row("-O", "no milk")}</dl></section>
  <section><h4>Sugar</h4><dl>${row("kosong", "0 spoons")}${row("siew dai", "1 spoon")}${row("(plain)", "2 spoons")}${row("ga dai", "3 spoons")}</dl></section>
  <section><h4>Hot or iced</h4><dl>${row("(plain)", "hot")}${row("peng", "add ice")}</dl></section>
  <p class="eg"><b>Kopi-C siew dai peng</b><br>coffee · evaporated milk · 1 spoon · ice</p>
  <p class="keys">Hold a pot or can over the cup to pour. Keys are on the labels.<br><kbd>Enter</kbd> serve · <kbd>⌫</kbd> pour away · <kbd>V</kbd> view · <kbd>C</kbd> clear table · <kbd>P</kbd> pause</p>`;
document.getElementById("ui").append(el);

let autoDay = null;
export function toggleCheat(show = el.hidden) {
  el.hidden = !show;
  document.body.classList.toggle("cheat-open", show);
  place();
}
// Sits in the left column under the HUD and shrinks to fit the space left there.
function place() {
  if (el.hidden) return;
  const hud = document.getElementById("hud");
  el.style.top = `${(hud.hidden ? 14 : hud.getBoundingClientRect().bottom) + 12}px`;
  fit(el, 14);
}
addEventListener("resize", place);
el.querySelector("#cheat-close").addEventListener("click", () => toggleCheat(false));
on("cheat", () => toggleCheat());

on("snapshot", (s) => {
  if (s.phase !== "open") { if (!el.hidden) toggleCheat(false); return; }
  if (autoDay !== s.day) { autoDay = s.day; toggleCheat(s.day <= 3); }
});
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if ((e.key === "l" || e.key === "L") && window.__hjk.last?.phase === "open") toggleCheat();
});
