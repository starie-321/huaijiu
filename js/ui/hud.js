// Top-left HUD: clock, day, cash box, reputation, event badge, pause/mute.
import { on, emit } from "../bus.js";
import { $, money, stars, esc } from "./util.js";

const hud = $("hud");
let key = "";
on("snapshot", (s) => {
  hud.hidden = s.phase !== "open";
  if (hud.hidden) return;
  const ev = s.event;
  const k = [s.clock_text, s.day, s.money, s.reputation, s.paused, ev && ev.name, s.loan, window.__hjk.muted].join("|");
  if (k === key) return;
  key = k;
  hud.innerHTML = `<div class="time">${esc(s.clock_text)}</div>
    <div class="row"><span>Day ${s.day}</span>${stars(s.reputation)}</div>
    <div class="row"><span>Cash box</span><span class="${s.money < 0 ? "neg" : ""}">${money(s.money)}</span></div>
    ${s.loan ? `<div class="row"><span>Ah Long loan</span><span class="neg">${money(s.loan)}</span></div>` : ""}
    <div class="badge" style="background:${ev ? ev.color || "#d7322b" : "#1f6b4f"}">${ev ? "Event: " + esc(ev.name) : "Normal day"}</div>
    <div class="tools"><button class="icon-btn" id="btn-pause" aria-pressed="${s.paused}">${s.paused ? "Resume (P)" : "Pause (P)"}</button>
    <button class="icon-btn" id="btn-settings">Sound</button><button class="icon-btn" id="btn-lingo" aria-label="Lingo cheat-sheet (L)">Lingo (L)</button></div>`;
});
hud.addEventListener("click", (e) => {
  const id = e.target.closest("button")?.id;
  if (id === "btn-pause") emit("act", { type: "pause", value: !window.__hjk.last.paused });
  if (id === "btn-settings") emit("settings");
  if (id === "btn-lingo") emit("cheat");
});
