// Kopitiam lingo cheat-sheet: L or the HUD button toggles it; shown automatically on days 1-3.
import { on } from "../bus.js";

const el = document.createElement("aside");
el.id = "cheat";
el.className = "panel";
el.hidden = true;
el.setAttribute("aria-label", "Kopitiam lingo cheat-sheet");
el.innerHTML = `<div class="cheat-head"><h3>Kopitiam lingo</h3><button class="icon-btn" id="cheat-close" aria-label="Close cheat-sheet">✕</button></div>
  <table>
    <tr><th>Kopi</th><td>coffee + condensed milk + sugar</td></tr>
    <tr><th>Teh</th><td>tea + condensed milk + sugar</td></tr>
    <tr><th>Milo / Yuan Yang</th><td>Milo, or half kopi half teh (condensed)</td></tr>
    <tr class="sep"><th>-O</th><td>no milk (still sweet)</td></tr>
    <tr><th>-C</th><td>evaporated milk instead</td></tr>
    <tr class="sep"><th>siew dai</th><td>less sugar</td></tr>
    <tr><th>ga dai</th><td>more sugar</td></tr>
    <tr><th>kosong</th><td>no sugar</td></tr>
    <tr class="sep"><th>peng</th><td>iced</td></tr>
  </table>
  <p class="eg">e.g. <b>Kopi-C siew dai peng</b> = coffee, evaporated milk, less sugar, iced.</p>
  <p class="hint"><kbd>L</kbd> show/hide · <kbd>Space</kbd> pour · <kbd>C</kbd> clear a dirty table · <kbd>P</kbd> pause</p>`;
document.getElementById("ui").append(el);

let autoDay = null;
export function toggleCheat(show = el.hidden) {
  el.hidden = !show;
  document.body.classList.toggle("cheat-open", show);
}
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
