// Drinks counter: pick base/milk/sugar/temp, hold to pour, plus kaya toast and eggs timers.
import { on, emit } from "../bus.js";
import { $, esc } from "./util.js";
import { sel, select } from "./tickets.js";
import { toast, act } from "../main.js";

const panel = $("brew");
const OPTS = {
  base: [["kopi", "Kopi"], ["teh", "Teh"], ["milo", "Milo"], ["yuanyang", "Yuan Yang"]],
  milk: [["condensed", "Condensed"], ["none", "-O (none)"], ["evaporated", "-C (evap)"]],
  sugar: [["normal", "Normal"], ["less", "Siew dai"], ["more", "Ga dai"], ["none", "Kosong"]],
  temp: [["hot", "Hot"], ["iced", "Peng (iced)"]],
};
const FOOD_BY_TEXT = { "Kaya toast set": "kaya_toast", "Soft-boiled eggs": "soft_eggs", "Mooncake": "mooncake" };
const FOOD_GAME = { kaya_toast: { label: "Kaya toast", secs: 3.0 }, soft_eggs: { label: "Soft eggs", secs: 4.4 }, mooncake: { label: "Mooncake", secs: 1.2 } };
export const POUR = { secs: 1.6 };
const ERR = { wrong_item: "Wrong order! Customer not happy.", out_of_stock: "Not enough stock for that!", towkay_busy: "Towkay is busy clearing a table…", no_order: "That order is gone.", bad_item: "Choose a drink first." };

const choice = { base: "kopi", milk: "condensed", sugar: "normal", temp: "hot" };
let snap = null, pour = null, food = null;

function need(key, val) {
  // stock keys a choice needs (mirrors engine/menu.py ingredients)
  if (key === "base") return { kopi: ["coffee"], teh: ["tea"], milo: ["milo"], yuanyang: ["coffee", "tea"] }[val];
  if (key === "milk") return val === "none" ? [] : [val];
  if (key === "sugar") return val === "none" ? [] : ["sugar"];
  if (key === "temp") return val === "iced" ? ["ice"] : [];
  return [];
}
const available = (key, val) => !snap || need(key, val).every((k) => (snap.stock[k] ?? 0) > (key === "sugar" && val === "more" ? 1 : 0));
const noMilk = () => choice.base === "milo" || choice.base === "yuanyang";

function drinkTarget() {
  const orders = snap?.orders || [];
  const s = orders.find((o) => o.id === sel.id);
  if (s && s.item === "drink") return s;
  return orders.find((o) => o.item === "drink") || null;
}
function foodTarget(kind) {
  return (snap?.orders || []).find((o) => o.item === "food" && FOOD_BY_TEXT[o.text] === kind) || null;
}
function bandFor(id) { return 0.55 + ((id * 13) % 17) / 100; }

function render() {
  const t = drinkTarget();
  const foods = Object.keys(FOOD_GAME).filter((f) => f !== "mooncake" || (snap?.prices && "mooncake" in snap.prices));
  panel.innerHTML = `<h2>Drinks counter <button class="drawer-tog icon-btn" aria-expanded="${!panel.classList.contains("collapsed")}" aria-label="Show or hide the drinks counter">${panel.classList.contains("collapsed") ? "▴ Show" : "▾ Hide"}</button></h2>
    <div class="tgt" id="brew-target">${t ? "Order: " + esc(t.text) + ` <small>(${esc(t.name)})</small>` : "No drink orders"}</div>
    ${Object.entries(OPTS).map(([k, opts]) => (k === "milk" && noMilk()) ? "" : `<div class="step"><b>${k[0].toUpperCase() + k.slice(1)}</b><div class="chips" data-k="${k}">${
      opts.map(([v, label]) => `<button class="chip ${choice[k] === v ? "on" : ""}" data-v="${v}" ${available(k, v) ? "" : "disabled title='Sold out'"}>${label}</button>`).join("")}</div></div>`).join("")}
    <div class="pour" id="pour-bar"><s style="left:${t ? bandFor(t.id) * 100 - 5 : 58}%;width:10%"></s><i></i></div>
    <button class="btn" id="btn-pour" ${t ? "" : "disabled"}>Hold to pour (Space)</button>
    <div class="foods">${foods.map((f) => `<button class="btn" data-food="${f}" ${foodTarget(f) || food?.kind === f ? "" : "disabled"}>${food?.kind === f ? "Serve now!" : FOOD_GAME[f].label}</button>`).join("")}</div>
    <div class="timer" id="food-timer" ${food ? "" : "hidden"}><s style="left:76%"></s><i></i></div>`;
}

let renderKey = "";
on("snapshot", (s) => {
  POUR.secs = 1.6 / (s.pour_speed || 1);
  snap = s;
  panel.hidden = s.phase !== "open";
  if (panel.hidden || pour) return;
  const t = drinkTarget();
  // Full rebuilds only when the drink target, stock or menu changes; food orders arriving just toggle
  // the food buttons, so a click on a chip is never lost to a rebuild mid-press.
  const k = [t?.id, t?.text, JSON.stringify(s.stock), "mooncake" in (s.prices || {}), food?.kind].join("|");
  if (k !== renderKey) { renderKey = k; render(); }
  else updateFoods();
});
function updateFoods() {
  for (const b of panel.querySelectorAll("[data-food]")) b.disabled = !(foodTarget(b.dataset.food) || food?.kind === b.dataset.food);
}
on("selected", () => { renderKey = ""; if (snap && !pour) render(); });

panel.addEventListener("click", (e) => {
  if (e.target.closest(".drawer-tog")) { panel.classList.toggle("collapsed"); render(); return; }
  const chip = e.target.closest(".chip");
  if (chip && !chip.disabled) {
    choice[chip.parentElement.dataset.k] = chip.dataset.v;
    if (noMilk()) choice.milk = "condensed";
    render();
    emit("sfx", "click");
    return;
  }
  const fb = e.target.closest("[data-food]");
  if (fb) foodClick(fb.dataset.food);
});

// ---- pouring
function startPour() {
  if (pour || !drinkTarget() || snap?.paused) return;
  pour = { start: performance.now(), target: drinkTarget() };
  emit("sfx", "pour-start");
}
function endPour() {
  if (!pour) return;
  const fill = Math.min(1.2, (performance.now() - pour.start) / 1000 / POUR.secs);
  const band = bandFor(pour.target.id);
  const quality = fill > 1 ? 0 : Math.max(0, Math.min(1, 1 - Math.abs(fill - band) * 4));
  const target = pour.target;
  pour = null;
  emit("sfx", "pour-stop");
  const r = act({ type: "serve", order_id: target.id, drink: { ...choice }, food: null, quality });
  if (!r.ok) toast(ERR[r.error] || r.error);
  else toast(quality > 0.85 ? "Perfect pour! Shiok!" : quality > 0.5 ? "Served." : "Served… a bit sloppy.");
  renderKey = "";
  render();
}
panel.addEventListener("pointerdown", (e) => { if (e.target.closest("#btn-pour") && !e.target.closest("#btn-pour").disabled) { e.preventDefault(); startPour(); } });
addEventListener("pointerup", () => endPour());
addEventListener("keydown", (e) => {
  if (e.code !== "Space" || e.repeat || panel.hidden || e.target.closest?.("input,textarea")) return;
  e.preventDefault();
  startPour();
});
addEventListener("keyup", (e) => { if (e.code === "Space") { e.preventDefault(); endPour(); } });

// ---- food timers
function foodClick(kind) {
  if (food && food.kind === kind) return finishFood();
  if (food) return;
  const t = foodTarget(kind);
  if (!t) return toast("No order for that.");
  food = { kind, start: performance.now(), target: t };
  emit("sfx", "sizzle");
  render();
}
function finishFood(burnt = false) {
  const g = FOOD_GAME[food.kind];
  const frac = Math.min(1, (performance.now() - food.start) / 1000 / g.secs);
  const quality = burnt ? 0.05 : Math.max(0, 1 - Math.abs(frac - 0.8) * 4);
  const f = food;
  food = null;
  const r = act({ type: "serve", order_id: f.target.id, drink: null, food: f.kind, quality });
  if (!r.ok) toast(ERR[r.error] || r.error);
  else toast(burnt ? "Aiyo, burnt!" : quality > 0.8 ? "Golden brown!" : "Served.");
  renderKey = "";
  render();
}

on("frame", () => {
  if (pour) {
    const fill = (performance.now() - pour.start) / 1000 / POUR.secs;
    const bar = document.querySelector("#pour-bar i");
    if (bar) bar.style.width = `${Math.min(100, fill * 100)}%`;
    emit("brewing");
    if (fill > 1.2) endPour();
  }
  if (food) {
    const frac = (performance.now() - food.start) / 1000 / FOOD_GAME[food.kind].secs;
    const bar = document.querySelector("#food-timer i");
    if (bar) bar.style.width = `${Math.min(100, frac * 100)}%`;
    if (frac >= 1) finishFood(true);
  }
});

export { select };
