// Counter controller: turns presses on the first-person counter (or keys) into real pours, sugar
// spoons, ice, grilled toast and soft-boiled eggs, then serves what was made to the matching order.
// The 3D side is js/scene/counter.js; shared state is js/prepstate.js.
import { on, emit } from "../bus.js";
import { $, esc } from "./util.js";
import { sel } from "./tickets.js";
import { toast, act } from "../main.js";
import { cup, food, live, RATE, LINE, BAND, SPILL, MILK_MIN, GRILL, EGG, level, isEmpty, classify, foodQuality,
  describe, resetCup, resetFood } from "../prepstate.js";

const card = $("brew"); // the small "what's in the cup" card under the counter
const FOOD_NAME = { kaya_toast: "Kaya toast", soft_eggs: "Soft-boiled eggs", mooncake: "Mooncake" };
const ERR = { wrong_item: "Wrong order! Customer not happy.", out_of_stock: "Not enough stock for that!", towkay_busy: "Towkay is busy clearing a table…", no_order: "That order is gone.", bad_item: "Make something first." };
const STOCK = { kopi: "coffee", teh: "tea", milo: "milo", condensed: "condensed", evaporated: "evaporated", sugar: "sugar", ice: "ice" };
const POURS = ["kopi", "teh", "milo", "condensed", "evaporated"];
const KEY = { 1: "kopi", 2: "teh", 3: "milo", 4: "condensed", 5: "evaporated" };
const FOOD_STOCK = { kaya_toast: ["bread", "kaya"], soft_eggs: ["eggs"], mooncake: [] };
const SUGAR_N = { none: 0, less: 1, normal: 2, more: 3 };
let snap = null, hintsOn = null;
const now = () => performance.now();
const hints = () => (hintsOn ?? (snap?.day ?? 1) <= 3);
const inStock = (k) => !snap || (snap.stock[STOCK[k]] ?? 1) > 0;
const foodStock = (k) => !snap || FOOD_STOCK[k].every((s) => (snap.stock[s] ?? 0) > 0);
const foodOn = (k) => k !== "mooncake" || (snap?.prices && "mooncake" in snap.prices);
const open = () => snap?.phase === "open" && !snap.paused;

function drinkTarget() {
  const orders = snap?.orders || [];
  const s = orders.find((o) => o.id === sel.id);
  return s && s.item === "drink" ? s : orders.find((o) => o.item === "drink") || null;
}
function foodTarget(kind) {
  const orders = snap?.orders || [];
  const s = orders.find((o) => o.id === sel.id);
  return s && s.food === kind ? s : orders.find((o) => o.food === kind) || null;
}
const same = (a, b) => a && b && a.base === b.base && a.milk === b.milk && a.sugar === b.sugar && a.temp === b.temp;

// The ideal cup for an order (used by hints and by tests): milk first, base up to the line.
export function recipe(d) {
  const r = { kopi: 0, teh: 0, milo: 0, condensed: 0, evaporated: 0, sugar: SUGAR_N[d.sugar] ?? 2, ice: d.temp === "iced" };
  const milk = d.base === "milo" || d.base === "yuanyang" ? "condensed" : d.milk;
  if (milk !== "none") r[milk] = 0.2;
  const base = LINE - (milk !== "none" ? 0.2 : 0);
  if (d.base === "yuanyang") { r.kopi = base / 2; r.teh = base / 2; } else r[d.base] = base;
  return r;
}

// ---------- pouring (hold) and taps
function startPour(id) {
  if (!open()) return;
  if (!inStock(id)) return toast(`Out of ${STOCK[id]}! Buy more after closing.`);
  if (live.pouring === id) return;
  if (isEmpty() && cup.forId == null) cup.forId = drinkTarget()?.id ?? null; // who this drink is for
  live.pouring = id;
  emit("sfx", "pour-start");
}
function stopPour() {
  if (!live.pouring) return;
  live.pouring = null;
  emit("sfx", "pour-stop");
  if (level() > SPILL) toast("Aiyo, it spilled over! Pour it away and start again.");
}
function fly(from, ms, then) {
  if (live.fly && live.fly.until > now()) return;
  live.fly = { from, ms, until: now() + ms };
  setTimeout(then, ms);
}
function addSugar() {
  if (!open()) return;
  if (!inStock("sugar")) return toast("Out of sugar!");
  if (cup.sugar >= 3) return toast("Three spoons is already ga dai!");
  if (isEmpty() && cup.forId == null) cup.forId = drinkTarget()?.id ?? null;
  emit("sfx", "click");
  fly("sugar", 450, () => { cup.sugar = Math.min(3, cup.sugar + 1); });
}
function addIce() {
  if (!open()) return;
  if (cup.ice) return toast("Already iced.");
  if (!inStock("ice")) return toast("Out of ice!");
  emit("sfx", "click");
  fly("ice", 400, () => { cup.ice = true; });
}
function pourAway() {
  if (isEmpty()) return;
  resetCup();
  emit("sfx", "pour-stop");
  toast("Poured away.");
}
function serveDrink() {
  if (!open()) return;
  if (live.pouring) stopPour();
  const r = classify();
  if (!r.drink) return toast(isEmpty() ? "The cup is empty. Hold a pot over it to pour." : "Pour kopi, teh or Milo first.");
  if (level() < BAND[0] - 0.25) return toast("Fill the cup to the line first.");
  const orders = snap?.orders || [];
  const t = [orders.find((o) => o.id === sel.id), ...orders].find((o) => o && same(o.drink, r.drink)) || drinkTarget();
  if (!t) return toast("No one is waiting for a drink. Keep it for the next order.");
  if (!same(t.drink, r.drink) && cup.forId != null && !orders.some((o) => o.id === cup.forId))
    return toast("That customer has left! Keep the drink for a matching order, or pour it away.");
  const res = act({ type: "serve", order_id: t.id, drink: r.drink, food: null, quality: r.quality });
  if (!res.ok) { toast(ERR[res.error] || res.error); if (res.error === "towkay_busy" || res.error === "out_of_stock") return; }
  else toast(same(t.drink, r.drink) ? (r.quality >= 0.95 ? "Ding! Order up." : `Order up… ${r.notes[0] || "not quite right"}.`) : "Ding! …that's not what they ordered.");
  emit("sfx", "click");
  resetCup();
}

// Toast: loaf -> on the grill -> off onto the plate -> kaya -> serve. Eggs: into the pot -> out onto
// the saucer -> soy sauce -> serve. Mooncake: plate a slice -> serve. One tap moves one step.
function foodStep(kind) {
  if (!open() || !foodOn(kind)) return;
  const f = food[kind];
  if (f.stage === "ready") return serveFood(kind);
  if (kind === "kaya_toast") {
    if (f.stage === "idle") { if (!foodStock(kind)) return toast("Out of bread or kaya!"); Object.assign(f, { stage: "grill", t0: now() }); emit("sfx", "click"); }
    else if (f.stage === "grill") { f.done = (now() - f.t0) / 1000; f.stage = "plated"; emit("sfx", "click"); toast(foodQuality(kind) >= 0.95 ? "Golden brown!" : f.done < GRILL.gold[0] ? "A bit pale…" : "Hmm, a bit dark…"); }
    else if (f.stage === "plated") { f.stage = "ready"; emit("sfx", "click"); }
  } else if (kind === "soft_eggs") {
    if (f.stage === "idle") { if (!foodStock(kind)) return toast("Out of eggs!"); Object.assign(f, { stage: "cook", t0: now() }); emit("sfx", "click"); }
    else if (f.stage === "cook") { f.done = (now() - f.t0) / 1000; f.stage = "bowl"; emit("sfx", "click"); toast(foodQuality(kind) >= 0.95 ? "Just right, runny yolk!" : f.done < EGG.good[0] ? "Too raw…" : "Overcooked…"); }
    else if (f.stage === "bowl") { f.stage = "ready"; emit("sfx", "click"); }
  } else if (f.stage === "idle") { f.stage = "ready"; emit("sfx", "click"); }
}
function serveFood(kind) {
  const t = foodTarget(kind);
  if (!t) return toast(`No one ordered ${FOOD_NAME[kind].toLowerCase()} yet. Keeping it warm.`);
  const q = foodQuality(kind);
  const r = act({ type: "serve", order_id: t.id, drink: null, food: kind, quality: q });
  if (!r.ok) { toast(ERR[r.error] || r.error); if (r.error === "towkay_busy") return; }
  else toast(q > 0.85 ? "Ding! Order up." : "Served… not your best.");
  resetFood(kind);
}

const TAP = { sugar: addSugar, ice: addIce, bell: serveDrink, sink: pourAway, toast: () => foodStep("kaya_toast"), eggs: () => foodStep("soft_eggs"), mooncake: () => foodStep("mooncake") };
on("prep", (e) => {
  if (e.type === "release") return stopPour();
  if (POURS.includes(e.id)) return startPour(e.id);
  TAP[e.id]?.();
});

// ---------- keys: hold 1-5 to pour; S sugar, I ice, Enter serve, Backspace pour away, T/E/K food, V view
const held = new Set();
addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || snap?.phase !== "open") return;
  if (e.target.closest?.("input,textarea,select")) return;
  const k = e.key.toLowerCase();
  if (KEY[k]) { e.preventDefault(); if (!e.repeat) { held.add(k); startPour(KEY[k]); } return; }
  if (e.repeat) return;
  if (k === "s") addSugar();
  else if (k === "i") addIce();
  else if (k === "enter") { e.preventDefault(); serveDrink(); }
  else if (k === "backspace") { e.preventDefault(); pourAway(); }
  else if (k === "t") foodStep("kaya_toast");
  else if (k === "e") foodStep("soft_eggs");
  else if (k === "k") foodStep("mooncake");
  else if (k === "v") emit("view");
});
addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase();
  if (held.delete(k) && live.pouring === KEY[k]) stopPour();
});
addEventListener("blur", () => { held.clear(); stopPour(); });

// ---------- every frame: pour, timers, label text and hints
on("frame", (dt) => {
  if (live.pouring) {
    if (!open()) stopPour();
    else { cup[live.pouring] += RATE[live.pouring] * (snap?.pour_speed || 1) * dt; emit("brewing"); }
  }
  const tst = food.kaya_toast, egg = food.soft_eggs;
  if (tst.stage === "grill" && (now() - tst.t0) / 1000 > GRILL.burnt + 3) { tst.done = GRILL.burnt + 3; tst.stage = "plated"; toast("Aiyo, the toast burnt!"); }
  if (egg.stage === "cook" && (now() - egg.t0) / 1000 > EGG.over + 2) { egg.done = EGG.over + 2; egg.stage = "bowl"; toast("Eggs overcooked!"); }
  updateLabels();
  renderCard();
});
const secs = (t0) => `${((now() - t0) / 1000).toFixed(0)}s`;
function updateLabels() {
  const st = {}, off = new Set(), hint = new Set();
  for (const k of [...POURS, "sugar", "ice"]) if (!inStock(k)) { off.add(k); st[k] = "out of stock"; }
  const tst = food.kaya_toast, egg = food.soft_eggs;
  st.toast = { idle: foodStock("kaya_toast") ? "tap to grill" : "no bread", grill: `${secs(tst.t0)} · tap to take off`, plated: "tap to spread kaya", ready: "tap to serve" }[tst.stage];
  st.eggs = { idle: foodStock("soft_eggs") ? "tap to boil" : "no eggs", cook: `${secs(egg.t0)} · tap to take out`, bowl: "tap for soy sauce", ready: "tap to serve" }[egg.stage];
  st.mooncake = food.mooncake.stage === "ready" ? "tap to serve" : "tap to plate";
  live.mooncake = foodOn("mooncake");
  for (const k of ["kaya_toast", "soft_eggs", "mooncake"]) if (food[k].stage === "ready" && foodTarget(k)) hint.add({ kaya_toast: "toast", soft_eggs: "eggs", mooncake: "mooncake" }[k]);
  if (hints()) {
    const t = drinkTarget();
    if (t?.drink) {
      const r = recipe(t.drink), c = classify(), lv = level();
      const wrongBase = POURS.slice(0, 3).some((b) => cup[b] > 0.1 && r[b] === 0);
      const wrongMilk = ["condensed", "evaporated"].some((m) => cup[m] >= MILK_MIN && r[m] === 0);
      if (wrongBase || wrongMilk || cup.sugar > r.sugar || (cup.ice && !r.ice) || lv > SPILL) hint.add("sink");
      else if (c.drink && same(c.drink, t.drink) && lv >= BAND[0]) hint.add("bell");
      else {
        for (const m of ["condensed", "evaporated"]) if (r[m] && cup[m] < r[m] - 0.05) hint.add(m);
        if (!hint.size) for (const b of ["kopi", "teh", "milo"]) if (r[b] && cup[b] < r[b] - 0.04 && lv < BAND[1]) hint.add(b);
        if (cup.sugar < r.sugar) hint.add("sugar");
        if (r.ice && !cup.ice) hint.add("ice");
      }
    }
  }
  live.status = st; live.off = off; live.hint = hint;
}

// ---------- the cup card: who it's for, what's in it, the fill gauge
card.innerHTML = `<div class="for" data-f="for"></div>
  <div class="gauge" aria-hidden="true"><i class="band"></i><i class="fill" data-f="fill"></i><i class="line"></i></div>
  <div class="in" data-f="in"></div>
  <div class="tools"><button class="icon-btn" data-do="hints" title="Highlight what the selected order needs">Hints</button>
  <button class="icon-btn" data-do="view" title="Switch view (V)">Shop view</button></div>`;
const cf = (k) => card.querySelector(`[data-f="${k}"]`);
const prev = {};
function renderCard() {
  const fp = live.view === "counter";
  const t = drinkTarget();
  const forTxt = t ? `For <b>${esc(t.name)}</b>${t.table != null ? ` · T${t.table + 1}` : ""}: <span class="ord">${esc(t.text)}</span>` : `<span class="muted">No drink orders right now</span>`;
  if (prev.for !== forTxt) cf("for").innerHTML = prev.for = forTxt;
  const lv = Math.min(level(), 1.1);
  const w = `${(lv / 1.1) * 100}%`;
  if (prev.w !== w) { cf("fill").style.width = prev.w = w; }
  const cls = level() > SPILL ? "over" : level() >= BAND[0] && level() <= BAND[1] ? "ok" : "";
  if (prev.cls !== cls) { cf("fill").className = "fill " + cls; prev.cls = cls; }
  const d = describe();
  if (prev.d !== d) cf("in").textContent = prev.d = d;
  const hv = String(hints());
  if (prev.h !== hv) { card.querySelector('[data-do="hints"]').setAttribute("aria-pressed", hv); prev.h = hv; }
  if (prev.fp !== fp) { card.querySelector('[data-do="view"]').textContent = fp ? "Shop view" : "Counter view"; card.classList.toggle("mini", !fp); prev.fp = fp; }
}
card.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  if (b.dataset.do === "hints") hintsOn = !hints();
  else emit("view");
});
// gauge geometry: band and line positions match the cup's fill line
card.style.setProperty("--band0", `${(BAND[0] / 1.1) * 100}%`);
card.style.setProperty("--band1", `${(BAND[1] / 1.1) * 100}%`);
card.style.setProperty("--line", `${(LINE / 1.1) * 100}%`);

let lastPhase = null;
on("snapshot", (s) => {
  snap = s;
  card.hidden = s.phase !== "open";
  if (s.phase !== lastPhase) { // a fresh counter for each day
    if (s.phase === "open" && lastPhase !== null && lastPhase !== "open") { resetCup(); for (const k of Object.keys(food)) resetFood(k); }
    lastPhase = s.phase;
  }
  if (s.phase !== "open") { stopPour(); return; }
  if (!foodOn("mooncake") && food.mooncake.stage !== "idle") resetFood("mooncake");
});

// Test hooks: fill the cup as a recipe would, press items, serve.
export const prep = {
  cup, food, live, recipe, classify,
  fill(d) { resetCup(); Object.assign(cup, recipe(d)); cup.forId = drinkTarget()?.id ?? null; },
  press: (id) => emit("prep", { type: "press", id }), release: () => emit("prep", { type: "release" }),
  serve: serveDrink, bin: pourAway, foodStep, addSugar, addIce,
};
if (window.__hjk) window.__hjk.prep = prep;
