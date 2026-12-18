// Prep station (right column): build each drink step by step in a cup you can see, grill kaya toast,
// soft-boil eggs and slice mooncakes. Every step has a short animation so the pace stays watchable.
import { on, emit } from "../bus.js";
import { $, esc } from "./util.js";
import { sel, select } from "./tickets.js";
import { toast, act } from "../main.js";
import { fit } from "./fit.js";

const panel = $("brew");
const OPTS = {
  base: [["kopi", "Kopi", "coffee"], ["teh", "Teh", "tea"], ["milo", "Milo", ""], ["yuanyang", "Yuan Yang", "kopi + teh"]],
  milk: [["condensed", "Condensed", "kopi / teh"], ["evaporated", "Evaporated", "-C"], ["none", "No milk", "-O"]],
  sugar: [["none", "Kosong", "no sugar"], ["less", "Siew dai", "less"], ["normal", "Normal", "2 spoons"], ["more", "Ga dai", "more"]],
  temp: [["hot", "Hot", "kopitiam cup"], ["iced", "Peng", "glass + ice"]],
};
const STEP_NAME = { base: "Pour the base", milk: "Add milk", sugar: "Add sugar", temp: "Hot or iced?" };
const STEP_SHORT = { base: "Base", milk: "Milk", sugar: "Sugar", temp: "Ice" };
const SPOONS = { none: 0, less: 1, normal: 2, more: 3 };
const BASE_COL = { kopi: "#4a2a18", teh: "#a8552a", milo: "#5e3b22", yuanyang: "#6e3a22" };
const MODES = [["drink", "☕", "Drinks"], ["kaya_toast", "🍞", "Toast"], ["soft_eggs", "🥚", "Eggs"], ["mooncake", "🥮", "Mooncake"]];
const FOOD_NAME = { kaya_toast: "Kaya toast", soft_eggs: "Soft-boiled eggs", mooncake: "Mooncake" };
// Food timings in real seconds.
export const GRILL = { gold: [3.8, 5.8], burnt: 9 };
export const EGG = { good: [5.0, 7.5], over: 10 };
const ERR = { wrong_item: "Wrong order! Customer not happy.", out_of_stock: "Not enough stock for that!", towkay_busy: "Towkay is busy clearing a table…", no_order: "That order is gone.", bad_item: "Make something first." };

let snap = null, mode = "drink", busyUntil = 0, animName = "", hintsOn = null;
const drink = { step: 0, base: null, milk: null, sugar: null, temp: null, forId: null };
const food = {
  kaya_toast: { stage: "idle", t0: 0, done: 0 },
  soft_eggs: { stage: "idle", t0: 0, done: 0 },
  mooncake: { stage: "idle" },
};
const ANIM = () => 700 / Math.sqrt(snap?.pour_speed || 1);
const now = () => performance.now();
const busy = () => now() < busyUntil;

function steps() { return drink.base === "milo" || drink.base === "yuanyang" ? ["base", "sugar", "temp"] : ["base", "milk", "sugar", "temp"]; }
function need(key, val) {
  if (key === "base") return { kopi: ["coffee"], teh: ["tea"], milo: ["milo"], yuanyang: ["coffee", "tea"] }[val];
  if (key === "milk") return val === "none" ? [] : [val];
  if (key === "sugar") return val === "none" ? [] : ["sugar"];
  if (key === "temp") return val === "iced" ? ["ice"] : [];
  return [];
}
const available = (key, val) => !snap || need(key, val).every((k) => (snap.stock[k] ?? 0) > (key === "sugar" && val === "more" ? 1 : 0));
const FOOD_STOCK = { kaya_toast: ["bread", "kaya"], soft_eggs: ["eggs"], mooncake: [] };
const foodStock = (k) => !snap || !FOOD_STOCK[k] || FOOD_STOCK[k].every((s) => (snap.stock[s] ?? 0) > 0);
const foodOn = (k) => k !== "mooncake" || (snap?.prices && "mooncake" in snap.prices);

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
const target = () => (mode === "drink" ? drinkTarget() : foodTarget(mode));
const count = (m) => (snap?.orders || []).filter((o) => (m === "drink" ? o.item === "drink" : o.food === m)).length;

// ---------- visuals
function cupSvg() {
  const iced = drink.temp === "iced";
  const lvl = drink.base ? (drink.milk === "evaporated" ? 0.78 : 0.7) : 0;
  const col = !drink.base ? "none" : drink.milk === "evaporated" ? mix(BASE_COL[drink.base], "#f4e2c4", 0.35) : BASE_COL[drink.base];
  const body = iced ? "M62 26 L138 26 L130 150 L70 150 Z" : "M52 62 L148 62 L138 142 Q100 156 62 142 Z";
  const top = iced ? 26 : 62, bot = iced ? 150 : 146;
  const y = bot - (bot - top) * lvl;
  const cream = drink.milk === "condensed" && drink.step > steps().indexOf("milk");
  return `<svg viewBox="0 0 200 170" class="cup-svg" aria-hidden="true">
    <defs><clipPath id="cupclip"><path d="${body}"/></clipPath></defs>
    <g class="stream ${animName === "pour" ? "on" : ""}"><rect x="96" y="-4" width="8" height="${y + 6}" rx="4" fill="${col === "none" ? "#7a4a2a" : col}"/></g>
    <g class="milkstream ${animName === "milk" ? "on" : ""}"><rect x="92" y="-4" width="7" height="${y + 6}" rx="3" fill="#f6ead0"/></g>
    ${iced ? "" : `<ellipse cx="100" cy="152" rx="74" ry="11" fill="#fff" stroke="#3b2416" stroke-width="4"/>`}
    ${iced ? "" : `<path d="M146 78 q30 4 20 34 q-6 14 -24 12" fill="none" stroke="#3b2416" stroke-width="7"/><path d="M146 78 q30 4 20 34 q-6 14 -24 12" fill="none" stroke="#fff" stroke-width="3"/>`}
    <path d="${body}" fill="${iced ? "#e8f6ff" : "#fff"}" stroke="none"/>
    <g clip-path="url(#cupclip)">
      <rect class="liquid" x="40" y="${y}" width="120" height="${bot - y + 10}" fill="${col}"/>
      ${cream ? `<rect class="cream" x="40" y="${bot - 16}" width="120" height="26" fill="#f6ead0"/>` : ""}
      ${drink.milk === "evaporated" && drink.base ? `<path d="M60 ${y + 6} q20 -6 40 0 t40 0" stroke="#fff6e6" stroke-width="5" fill="none" opacity=".8"/>` : ""}
      ${iced ? [0, 1, 2].map((i) => `<rect class="ice" x="${76 + i * 18}" y="${y - 6 + (i % 2) * 14}" width="20" height="20" rx="5" fill="#ffffffcc" stroke="#9cc9e0" stroke-width="2" transform="rotate(${i * 17 - 12} ${86 + i * 18} ${y + 4})"/>`).join("") : ""}
      ${animName === "sugar" ? [0, 1, 2, 3, 4, 5].map((i) => `<circle class="grain" cx="${86 + i * 5}" cy="${top - 10}" r="2.5" fill="#fff" style="animation-delay:${i * 60}ms"/>`).join("") : ""}
    </g>
    <path d="${body}" fill="none" stroke="#3b2416" stroke-width="5" stroke-linejoin="round"/>
    ${drink.temp === "hot" ? `<g class="steam"><path d="M84 52 q-8 -12 0 -24 t0 -24"/><path d="M100 50 q-8 -12 0 -24 t0 -24"/><path d="M116 52 q-8 -12 0 -24 t0 -24"/></g>` : ""}
    ${drink.sugar != null && drink.step > steps().indexOf("sugar") ? `<g class="spoons">${Array.from({ length: SPOONS[drink.sugar] }, (_, i) => `<text x="${8}" y="${40 + i * 26}" font-size="22">🥄</text>`).join("") || `<text x="4" y="44" font-size="13" font-weight="800" fill="#8a6a4a">kosong</text>`}</g>` : ""}
  </svg>`;
}
function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
function toastCol(t) {
  const stops = [[0, "#f7e3b5"], [GRILL.gold[0], "#e3a54e"], [GRILL.gold[1], "#c07a2c"], [GRILL.burnt, "#2a1a10"]];
  for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) return mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0]));
  return "#1a100a";
}
function toastSvg() {
  const f = food.kaya_toast;
  const t = f.stage === "grill" ? (now() - f.t0) / 1000 : f.done;
  const onGrill = f.stage === "grill";
  const spread = f.stage === "ready" || animName === "spread";
  return `<svg viewBox="0 0 200 170" aria-hidden="true">
    <rect x="20" y="${onGrill ? 108 : 120}" width="160" height="40" rx="8" fill="#3a3a3a"/>
    ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${30 + i * 21}" y="${onGrill ? 100 : 112}" width="8" height="10" fill="#e04a3a" opacity="${onGrill ? 0.9 : 0.25}"/>`).join("")}
    ${f.stage === "idle" ? `<rect x="60" y="30" width="80" height="62" rx="14" fill="#f7e3b5" stroke="#3b2416" stroke-width="4" opacity=".45"/><text x="100" y="68" text-anchor="middle" font-size="14" font-weight="800" fill="#8a6a4a">bread</text>` : `
    <g class="slice" transform="translate(0 ${onGrill ? 36 : 6})">
      <rect id="toast-slice" x="52" y="30" width="96" height="66" rx="16" fill="${toastCol(t)}" stroke="#3b2416" stroke-width="4"/>
      ${spread ? `<rect class="kaya" x="62" y="40" width="76" height="46" rx="10" fill="#9b7a1e" opacity=".85"/><rect x="88" y="52" width="26" height="14" rx="3" fill="#fff2b0" stroke="#d9b84a" stroke-width="2"/><line x1="54" y1="94" x2="146" y2="32" stroke="#3b2416" stroke-width="3"/>` : ""}
    </g>`}
    ${t > GRILL.gold[1] + 1 && f.stage !== "idle" ? `<g class="smoke"><circle cx="80" cy="40" r="10"/><circle cx="110" cy="30" r="13"/><circle cx="130" cy="44" r="9"/></g>` : ""}
  </svg>`;
}
function ringPath(frac, r = 52) {
  const a = Math.min(0.9999, Math.max(0, frac)) * Math.PI * 2;
  return `M100 ${85 - r} A${r} ${r} 0 ${a > Math.PI ? 1 : 0} 1 ${100 + Math.sin(a) * r} ${85 - Math.cos(a) * r}`;
}
function eggSvg() {
  const f = food.soft_eggs;
  const t = f.stage === "cook" ? (now() - f.t0) / 1000 : f.done;
  const frac = t / EGG.over;
  const cracked = f.stage === "season" || f.stage === "ready";
  return `<svg viewBox="0 0 200 170" aria-hidden="true">
    ${f.stage === "cook" ? `<circle cx="100" cy="85" r="52" fill="none" stroke="#e6d6b5" stroke-width="10"/>
      <path d="${ringPath(EGG.good[1] / EGG.over)}" fill="none" stroke="#1f6b4f" stroke-width="10" opacity=".35"/>
      <path id="egg-ring" d="${ringPath(frac)}" fill="none" stroke="${t > EGG.good[1] ? "#d7322b" : t >= EGG.good[0] ? "#1f6b4f" : "#e9a10f"}" stroke-width="10" stroke-linecap="round"/>
      <ellipse cx="100" cy="100" rx="34" ry="14" fill="#9cc9e0"/><ellipse cx="90" cy="92" rx="11" ry="14" fill="#fbf3e4" stroke="#3b2416" stroke-width="3"/><ellipse cx="110" cy="92" rx="11" ry="14" fill="#fbf3e4" stroke="#3b2416" stroke-width="3"/>
      <text x="100" y="64" text-anchor="middle" font-size="14" font-weight="800" fill="#3b2416">${Math.max(0, t).toFixed(1)}s</text>` : `
      <path d="M44 92 Q100 160 156 92 Z" fill="#fff" stroke="#3b2416" stroke-width="5"/>
      ${cracked ? `<ellipse cx="100" cy="98" rx="40" ry="12" fill="#fbf3e4"/><circle cx="90" cy="98" r="9" fill="#f0a020"/><circle cx="112" cy="100" r="9" fill="#f0a020"/>
        ${f.stage === "ready" || animName === "season" ? `<path d="M74 96 q26 10 52 0" stroke="#3b1a0a" stroke-width="4" fill="none"/><circle cx="96" cy="92" r="1.6" fill="#222"/><circle cx="104" cy="104" r="1.6" fill="#222"/><circle cx="84" cy="102" r="1.6" fill="#222"/>` : ""}`
      : `<ellipse cx="82" cy="70" rx="14" ry="18" fill="#fbf3e4" stroke="#3b2416" stroke-width="3"/><ellipse cx="118" cy="70" rx="14" ry="18" fill="#fbf3e4" stroke="#3b2416" stroke-width="3"/>`}`}
  </svg>`;
}
function mooncakeSvg() {
  const sliced = food.mooncake.stage === "ready";
  return `<svg viewBox="0 0 200 170" aria-hidden="true">
    <ellipse cx="100" cy="128" rx="74" ry="14" fill="#fff" stroke="#3b2416" stroke-width="4"/>
    <circle cx="100" cy="86" r="44" fill="#c07a2c" stroke="#3b2416" stroke-width="4"/>
    <circle cx="100" cy="86" r="30" fill="none" stroke="#8b4a1a" stroke-width="3" stroke-dasharray="6 5"/>
    ${sliced ? `<path d="M100 86 L100 42 A44 44 0 0 1 144 86 Z" fill="#e7c48a" stroke="#3b2416" stroke-width="3"/><circle cx="116" cy="72" r="8" fill="#f0a020"/><line x1="56" y1="86" x2="144" y2="86" stroke="#3b2416" stroke-width="3"/>` : ""}
  </svg>`;
}

// ---------- layout
function stepBar() {
  const st = steps();
  return `<ol class="prep-steps">${st.map((k, i) => `<li class="${i < drink.step ? "done" : i === drink.step ? "cur" : ""}">${STEP_SHORT[k]}</li>`).join("")}<li class="${drink.step >= st.length ? "cur" : ""}">Serve</li></ol>`;
}
function hintFor(key) {
  const t = drinkTarget();
  return hints() && t?.drink ? t.drink[key] : null;
}
function hints() { return hintsOn ?? (snap?.day ?? 1) <= 3; }

function drinkBody() {
  const st = steps();
  const key = st[drink.step];
  const opts = key ? `<div class="prep-q">${STEP_NAME[key]}</div><div class="prep-opts n${OPTS[key].length}">${OPTS[key].map(([v, label, sub], i) =>
    `<button class="opt${hintFor(key) === v ? " hint" : ""}" data-k="${key}" data-v="${v}" ${available(key, v) ? "" : "disabled"}><kbd>${i + 1}</kbd><b>${label}</b><small>${available(key, v) ? sub : "sold out"}</small></button>`).join("")}</div>`
    : `<div class="prep-q">Ready! Stir and serve</div>`;
  return `<div class="stage">${cupSvg()}</div>${stepBar()}${opts}
    <div class="prep-act"><button class="btn ghost" data-do="reset" ${drink.step ? "" : "disabled"}>↺ Pour away <kbd>⌫</kbd></button>
    <button class="btn alt" data-do="serve" ${key ? "disabled" : ""}>Serve ➜ <kbd>↵</kbd></button></div>`;
}
function foodBody(kind) {
  const f = food[kind];
  const svg = kind === "kaya_toast" ? toastSvg() : kind === "soft_eggs" ? eggSvg() : mooncakeSvg();
  let q = "", primary = "", stock = foodStock(kind);
  if (kind === "kaya_toast") {
    q = { idle: "Put bread on the charcoal grill", grill: "Take it off when golden brown", spread: "Spread kaya & butter", ready: "Ready! Serve it" }[f.stage];
    primary = { idle: "Grill bread", grill: "Take off grill", spread: "Spread kaya", ready: "" }[f.stage];
  } else if (kind === "soft_eggs") {
    q = { idle: "Crack two eggs into hot water", cook: "Take out when the ring turns green", season: "Add soy sauce & pepper", ready: "Ready! Serve it" }[f.stage];
    primary = { idle: "Crack eggs", cook: "Take out", season: "Add soy & pepper", ready: "" }[f.stage];
  } else {
    q = f.stage === "ready" ? "Ready! Serve it" : "Slice the mooncake";
    primary = f.stage === "ready" ? "" : "Slice";
  }
  if (f.stage === "idle" && !stock) q = "Sold out — restock after closing";
  return `<div class="stage">${svg}</div><div class="prep-q">${q}</div>
    <div class="prep-opts n1">${primary ? `<button class="opt big" data-do="food" ${f.stage === "idle" && !stock ? "disabled" : ""}><kbd>1</kbd><b>${primary}</b></button>` : ""}</div>
    <div class="prep-act"><button class="btn ghost" data-do="bin" ${f.stage === "idle" ? "disabled" : ""}>🗑 Bin it <kbd>⌫</kbd></button>
    <button class="btn alt" data-do="serve" ${f.stage === "ready" ? "" : "disabled"}>Serve ➜ <kbd>↵</kbd></button></div>`;
}
function tabs() {
  return `<div class="prep-tabs" role="tablist">${MODES.filter(([m]) => m === "drink" || foodOn(m)).map(([m, ico, label]) => {
    const n = count(m), st = food[m]?.stage;
    const alert = m === "kaya_toast" && st === "grill" ? " cooking" : m === "soft_eggs" && st === "cook" ? " cooking" : "";
    return `<button role="tab" data-mode="${m}" class="${m === mode ? "on" : ""}${alert}" aria-selected="${m === mode}"><span>${ico}</span>${label}<i class="cnt" ${n ? "" : "hidden"}>${n}</i></button>`;
  }).join("")}</div>`;
}
function tgtText() {
  const t = target();
  if (!t) return mode === "drink" ? "No drink orders right now" : `No ${FOOD_NAME[mode].toLowerCase()} orders`;
  return `For <b>${esc(t.name)}</b>${t.table != null ? ` · T${t.table + 1}` : ""}: <span class="ord">${esc(t.text)}</span>`;
}
function render() {
  panel.innerHTML = `<h2>Prep station <button class="icon-btn hint-tog" aria-pressed="${hints()}" title="Highlight the right choice for the selected order">Hints</button></h2>
    ${tabs()}<div class="tgt" id="brew-target">${tgtText()}</div>
    <div class="prep-body">${mode === "drink" ? drinkBody() : foodBody(mode)}</div>`;
  panel.classList.toggle("busy", busy());
  fit(panel);
}
function refreshStage() {
  const st = panel.querySelector(".stage");
  if (!st) return;
  st.innerHTML = mode === "drink" ? cupSvg() : mode === "kaya_toast" ? toastSvg() : mode === "soft_eggs" ? eggSvg() : mooncakeSvg();
}

// ---------- snapshot sync (light updates; full renders only when structure changes)
let renderKey = "";
on("snapshot", (s) => {
  snap = s;
  panel.hidden = s.phase !== "open";
  if (panel.hidden) return;
  if (mode !== "drink" && !foodOn(mode)) mode = "drink";
  const avail = Object.entries(OPTS).map(([k, o]) => o.map(([v]) => +available(k, v)).join("")).join("") + MODES.map(([m]) => +foodStock(m) + "" + +foodOn(m)).join("");
  const t = drinkTarget();
  const k = [avail, hints() && t?.id, s.day].join("|");
  if (k !== renderKey && !busy()) { renderKey = k; render(); return; }
  const tg = $("brew-target");
  if (tg) { const h = tgtText(); if (tg.innerHTML !== h) tg.innerHTML = h; }
  for (const b of panel.querySelectorAll(".prep-tabs [data-mode]")) {
    const n = count(b.dataset.mode), c = b.querySelector(".cnt");
    c.hidden = !n; c.textContent = n;
  }
});
on("selected", (id) => {
  const o = snap?.orders.find((x) => x.id === id);
  if (o && !busy()) {
    const want = o.item === "drink" ? "drink" : o.food;
    // follow the ticket to its station unless something is half made there
    if (want && want !== mode && (mode !== "drink" || drink.step === 0) ) mode = want;
  }
  renderKey = "";
  if (snap && !busy()) render();
});

// ---------- actions
function animate(name, ms, then) {
  animName = name;
  busyUntil = now() + ms;
  emit("brewing");
  refreshStage();
  panel.classList.add("busy");
  setTimeout(() => { animName = ""; then?.(); render(); }, ms);
}
function choose(key, val) {
  if (busy() || steps()[drink.step] !== key || !available(key, val)) return;
  drink[key] = val;
  if (key === "base") drink.forId = drinkTarget()?.id ?? null; // who this drink is being made for
  emit("sfx", key === "base" || key === "milk" ? "pour-start" : "click");
  const name = { base: "pour", milk: "milk", sugar: "sugar", temp: "temp" }[key];
  animate(name, key === "temp" ? ANIM() * 0.6 : ANIM(), () => {
    if (key === "base" || key === "milk") emit("sfx", "pour-stop");
    drink.step++;
    if (key === "base" && (val === "milo" || val === "yuanyang")) drink.milk = "condensed";
  });
}
function resetDrink() { Object.assign(drink, { step: 0, base: null, milk: null, sugar: null, temp: null, forId: null }); }
const same = (a, b) => a && b && a.base === b.base && a.milk === b.milk && a.sugar === b.sugar && a.temp === b.temp;
function serve() {
  if (busy()) return;
  if (mode === "drink") {
    if (drink.step < steps().length) return;
    const d = { base: drink.base, milk: drink.milk, sugar: drink.sugar, temp: drink.temp };
    const orders = snap?.orders || [];
    // an order this drink matches exactly (the selected one first), else the selected/oldest drink order
    const t = [orders.find((o) => o.id === sel.id), ...orders].find((o) => o && same(o.drink, d)) || drinkTarget();
    if (!t) return toast("No one is waiting for a drink. Keep it until the next order comes.");
    if (!same(t.drink, d) && drink.forId != null && !orders.some((o) => o.id === drink.forId))
      return toast("That customer has left! Keep the drink for a matching order, or pour it away.");
    animate("stir", 380, () => {
      const r = act({ type: "serve", order_id: t.id, drink: d, food: null, quality: 1.0 });
      if (!r.ok) { toast(ERR[r.error] || r.error); if (r.error === "towkay_busy") return; }
      else toast("Order up! Delivering…");
      resetDrink();
    });
    return;
  }
  const f = food[mode];
  if (f.stage !== "ready") return;
  const t = foodTarget(mode);
  if (!t) return toast(`No one ordered ${FOOD_NAME[mode].toLowerCase()} yet. Keeping it warm.`);
  const kind = mode;
  const r = act({ type: "serve", order_id: t.id, drink: null, food: kind, quality: foodQuality(kind) });
  if (!r.ok) { toast(ERR[r.error] || r.error); if (r.error === "towkay_busy") return; }
  else toast(foodQuality(kind) > 0.85 ? "Perfect! Delivering…" : "Served… not your best.");
  food[kind] = { stage: "idle", t0: 0, done: 0 };
  render();
}
export function foodQuality(kind) {
  const f = food[kind];
  if (kind === "kaya_toast") {
    const t = f.done;
    if (t >= GRILL.burnt) return 0.1;
    if (t < GRILL.gold[0]) return Math.max(0.2, 1 - (GRILL.gold[0] - t) * 0.22);
    if (t > GRILL.gold[1]) return Math.max(0.15, 1 - (t - GRILL.gold[1]) * 0.28);
    return 1;
  }
  if (kind === "soft_eggs") {
    const t = f.done;
    if (t < EGG.good[0]) return Math.max(0.2, 1 - (EGG.good[0] - t) * 0.2);
    if (t > EGG.good[1]) return Math.max(0.25, 1 - (t - EGG.good[1]) * 0.25);
    return 1;
  }
  return 1;
}
function foodStep() {
  if (busy()) return;
  const kind = mode, f = food[kind];
  if (kind === "kaya_toast") {
    if (f.stage === "idle" && foodStock(kind)) { f.stage = "grill"; f.t0 = now(); emit("sfx", "sizzle"); render(); }
    else if (f.stage === "grill") { f.done = (now() - f.t0) / 1000; f.stage = "spread"; render(); }
    else if (f.stage === "spread") animate("spread", ANIM() * 1.1, () => { f.stage = "ready"; });
  } else if (kind === "soft_eggs") {
    if (f.stage === "idle" && foodStock(kind)) animate("crack", ANIM() * 0.8, () => { f.stage = "cook"; f.t0 = now(); emit("sfx", "sizzle"); });
    else if (f.stage === "cook") { f.done = (now() - f.t0) / 1000; f.stage = "season"; render(); }
    else if (f.stage === "season") animate("season", ANIM() * 0.9, () => { f.stage = "ready"; });
  } else if (f.stage === "idle") animate("slice", ANIM(), () => { f.stage = "ready"; });
}
function bin() {
  if (busy()) return;
  if (mode === "drink") { if (drink.step) { resetDrink(); emit("sfx", "click"); render(); } return; }
  food[mode] = { stage: "idle", t0: 0, done: 0 };
  render();
}
function setMode(m) { if (m !== mode && !busy()) { mode = m; emit("sfx", "click"); render(); } }

panel.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  if (b.classList.contains("hint-tog")) { hintsOn = !hints(); render(); return; }
  if (b.dataset.mode) return setMode(b.dataset.mode);
  if (b.dataset.k) return choose(b.dataset.k, b.dataset.v);
  if (b.dataset.do === "serve") return serve();
  if (b.dataset.do === "reset" || b.dataset.do === "bin") return bin();
  if (b.dataset.do === "food") return foodStep();
});
addEventListener("keydown", (e) => {
  if (panel.hidden || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input,textarea,select")) return;
  if (window.__hjk?.last?.paused) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 4) {
    if (mode === "drink") { const key = steps()[drink.step]; const o = key && OPTS[key][n - 1]; if (o) choose(key, o[0]); }
    else if (n === 1) foodStep();
    e.preventDefault();
  } else if (e.key === "Enter") { serve(); e.preventDefault(); }
  else if (e.key === "Backspace") { bin(); e.preventDefault(); }
  else if (e.key === "d" || e.key === "D") setMode("drink");
  else if (e.key === "t" || e.key === "T") setMode("kaya_toast");
  else if (e.key === "e" || e.key === "E") setMode("soft_eggs");
  else if ((e.key === "k" || e.key === "K") && foodOn("mooncake")) setMode("mooncake");
});

// ---------- live timers: grill colour, egg ring, burnt/overcooked detection, tab pulses
on("frame", () => {
  const tst = food.kaya_toast, egg = food.soft_eggs;
  if (tst.stage === "grill" && (now() - tst.t0) / 1000 > GRILL.burnt + 3) { tst.stage = "spread"; tst.done = GRILL.burnt + 3; toast("Aiyo, the toast burnt!"); if (mode === "kaya_toast") render(); }
  if (egg.stage === "cook" && (now() - egg.t0) / 1000 > EGG.over + 2) { egg.stage = "season"; egg.done = EGG.over + 2; toast("Eggs overcooked!"); if (mode === "soft_eggs") render(); }
  if ((mode === "kaya_toast" && tst.stage === "grill") || (mode === "soft_eggs" && egg.stage === "cook")) refreshStage();
  if (tst.stage === "grill" || egg.stage === "cook") emit("brewing");
});

export const prep = { drink, food, get mode() { return mode; }, setMode, choose, serve, foodStep, bin };
if (window.__hjk) window.__hjk.prep = prep;
export { select };
