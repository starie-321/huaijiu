// Top-left HUD: clock, day, cash box, reputation, event badge, pause/mute.
// Built once and updated in place, so its buttons keep focus and never vanish mid-click.
import { on, emit } from "../bus.js";
import { $, money, stars, esc } from "./util.js";

const hud = $("hud");
hud.innerHTML = `<div class="time" data-f="time"></div>
  <div class="row"><span data-f="day"></span><span data-f="stars"></span></div>
  <div class="row"><span>Cash box</span><span data-f="money"></span></div>
  <div class="row" data-f="loanrow" hidden><span>Ah Long loan</span><span class="neg" data-f="loan"></span></div>
  <div class="badge" data-f="badge"></div>
  <div class="tools"><button class="icon-btn" id="btn-pause" aria-pressed="false" title="Pause (P)">Pause</button>
  <button class="icon-btn" id="btn-settings">Sound</button><button class="icon-btn" id="btn-lingo" aria-label="Lingo cheat-sheet (L)" title="Lingo cheat-sheet (L)">Lingo</button></div>`;
const f = (k) => hud.querySelector(`[data-f="${k}"]`);
const els = { time: f("time"), day: f("day"), stars: f("stars"), money: f("money"), loanrow: f("loanrow"), loan: f("loan"), badge: f("badge") };
const pauseBtn = $("btn-pause");
const prev = {};
function set(key, value, apply) {
  if (prev[key] === value) return;
  prev[key] = value;
  apply(value);
}

on("snapshot", (s) => {
  hud.hidden = s.phase !== "open";
  if (hud.hidden) return;
  const ev = s.event;
  set("time", s.clock_text, (v) => (els.time.textContent = v));
  set("day", s.day, (v) => (els.day.textContent = `Day ${v}`));
  set("stars", s.reputation, (v) => (els.stars.outerHTML = stars(v).replace(/^<(\w+)/, '<$1 data-f="stars"'), els.stars = f("stars")));
  set("money", s.money, (v) => { els.money.textContent = money(v); els.money.className = v < 0 ? "neg" : ""; });
  set("loan", s.loan, (v) => { els.loanrow.hidden = !v; els.loan.textContent = money(v); });
  set("badge", ev ? ev.id : "", () => {
    els.badge.style.background = ev ? ev.color || "#d7322b" : "#1f6b4f";
    els.badge.innerHTML = ev ? "Event: " + esc(ev.name) : "Normal day";
  });
  set("paused", s.paused, (v) => { pauseBtn.textContent = v ? "Resume" : "Pause"; pauseBtn.setAttribute("aria-pressed", String(v)); });
});
hud.addEventListener("click", (e) => {
  const id = e.target.closest("button")?.id;
  if (id === "btn-pause") emit("act", { type: "pause", value: !window.__hjk.last.paused });
  if (id === "btn-settings") emit("settings");
  if (id === "btn-lingo") emit("cheat");
});
