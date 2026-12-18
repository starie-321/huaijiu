// Kopitiam lingo cheat-sheet: L or the HUD button toggles it; shown automatically on days 1-3.
import { on } from "../bus.js";
import { fit } from "./fit.js";

const el = document.createElement("aside");
el.id = "cheat";
el.className = "panel";
el.hidden = true;
el.setAttribute("aria-label", "Kopitiam lingo cheat-sheet");
el.innerHTML = `<div class="cheat-head"><h3>Kopitiam lingo</h3><button class="icon-btn" id="cheat-close" aria-label="Close cheat-sheet">✕</button></div>
  <table>
    <tr><th>Kopi</th><td>coffee + condensed milk</td></tr>
    <tr><th>Teh</th><td>tea + condensed milk</td></tr>
    <tr><th>Milo</th><td>chocolate malt</td></tr>
    <tr><th>Yuan Yang</th><td>half kopi, half teh</td></tr>
    <tr class="sep"><th>-O</th><td>no milk</td></tr>
    <tr><th>-C</th><td>evaporated milk</td></tr>
    <tr class="sep"><th>kosong</th><td>no sugar</td></tr>
    <tr><th>siew dai</th><td>less sugar</td></tr>
    <tr><th>ga dai</th><td>more sugar</td></tr>
    <tr class="sep"><th>peng</th><td>iced (else hot)</td></tr>
  </table>
  <p class="eg">Sugar is normal unless the order says otherwise.<br>e.g. <b>Kopi-C siew dai peng</b> = coffee, evaporated milk, less sugar, iced.</p>
  <p class="hint"><kbd>1</kbd>–<kbd>4</kbd> choose · <kbd>↵</kbd> serve · <kbd>⌫</kbd> pour away · <kbd>D</kbd>/<kbd>T</kbd>/<kbd>E</kbd> drinks, toast, eggs · <kbd>C</kbd> clear table · <kbd>L</kbd> this sheet · <kbd>P</kbd> pause</p>`;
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
