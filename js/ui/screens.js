// Full-screen cards: title, morning briefing, end-of-day ledger, pause. Also table clicks.
import { on, emit } from "../bus.js";
import { $, money, esc, stars } from "./util.js";
import { act, toast } from "../main.js";
import { pickTable } from "../scene/index.js";

const screen = $("screen");
const STOCK_NAMES = { coffee: "Coffee powder", tea: "Tea leaves", condensed: "Condensed milk", evaporated: "Evaporated milk",
  sugar: "Sugar", milo: "Milo", bread: "Bread", kaya: "Kaya", eggs: "Eggs", ice: "Ice" };
const PRICE_NAMES = { kopi: "Kopi", teh: "Teh", milo: "Milo", yuanyang: "Yuan Yang", iced_extra: "Peng (extra)", kaya_toast: "Kaya toast set", soft_eggs: "Soft eggs", mooncake: "Mooncake" };
const LOW = { coffee: 25, tea: 20, condensed: 20, evaporated: 15, sugar: 50, milo: 8, bread: 14, kaya: 7, eggs: 14, ice: 25 };
const ERR = { not_enough_money: "Not enough money!", loan_limit: "The Ah Long won't lend you more.", out_of_range: "Price out of range.",
  owned: "You already have that.", needs_extra_table_1: "Buy the first extra table first.", max_helpers: "Three waiters is the most the shop can fit.",
  no_helpers: "No waiters left to let go.", in_use: "That stall is already in another slot.", locked: "Buy the fourth stall slot first." };
const TABS = ["Stock", "Prices", "Upgrades", "Staff", "Stalls"];
let lastPhase = null, mode = null, tab = "Stock";

export function showTitle(hasSave) {
  mode = "title";
  requestAnimationFrame(fitCard);
  screen.innerHTML = `<div class="card panel title-card"><h2>懷舊咖啡店</h2><div class="sub">Huai Jiu Kopitiam</div>
    <p>You are the towkay. Brew the kopi, keep the uncles happy, and keep the shop running.</p>
    <div class="actions">${hasSave ? '<button class="btn alt" id="btn-continue">Continue</button>' : ""}
    <button class="btn" id="btn-new">New game</button></div>
    <p style="font-size:13px">Click anywhere to start the music · hold a pot over the cup to pour · Enter serves · V switches view · P pauses</p>
    <p class="ver">Version 3 · first-person counter</p></div>`;
}
on("title", ({ hasSave }) => showTitle(hasSave));

function stockRows(s, buy) {
  return Object.entries(STOCK_NAMES).map(([k, name]) => {
    const n = s.stock[k] ?? 0, low = n < LOW[k];
    return `<div class="line ${low ? "low" : ""}"><span>${name}</span><span class="q"><b class="${low ? "negv" : ""}">${n}</b>${buy ? `
      <button data-buy="${k}" data-n="5" aria-label="Buy 5 ${name}">+5</button><button data-buy="${k}" data-n="20" aria-label="Buy 20 ${name}">+20</button>
      <small>${money(s.stock_cost[k])}/ea</small>` : ""}</span></div>`;
  }).join("");
}
function priceRows(s) {
  return Object.entries(s.prices).map(([k, c]) => `<div class="line"><span>${PRICE_NAMES[k] || k}</span><span class="q">
    <button data-price="${k}" data-d="-5" aria-label="Lower ${k} price">−</button><b>${money(c)}</b><button data-price="${k}" data-d="5" aria-label="Raise ${k} price">+</button></span></div>`).join("");
}
const actBtn = (obj, label, opts = "") => `<button data-act='${esc(JSON.stringify(obj))}' data-k="${obj.type}${obj.id ? "-" + obj.id : ""}" ${opts}>${label}</button>`;
function upgradeRows(s) {
  const own = new Set(s.upgrades || []);
  return Object.entries(s.catalog.upgrades).map(([id, u]) => {
    const has = own.has(id), blocked = u.needs && !own.has(u.needs);
    return `<div class="line upg ${has ? "owned" : ""}"><span>${esc(u.name)}<small>${esc(u.desc)}</small></span><span class="q">${has ? "<b>Owned ✓</b>"
      : actBtn({ type: "buy_upgrade", id }, money(u.cost), `${blocked || s.money < u.cost ? "disabled" : ""} aria-label="Buy ${esc(u.name)} for ${money(u.cost)}"`)}</span></div>`;
  }).join("");
}
function staffRows(s) {
  const c = s.catalog;
  return `<div class="line"><span>Waiters (clear tables, carry orders)<small>${money(c.wage)} wage each per day</small></span><span class="q">
    ${actBtn({ type: "fire" }, "−", `${s.helper_count ? "" : "disabled"} aria-label="Let a waiter go"`)}<b>${s.helper_count}</b>
    ${actBtn({ type: "hire" }, "+", `${s.helper_count >= c.max_helpers ? "disabled" : ""} aria-label="Hire a waiter"`)}</span></div>
    <p class="hint">Waiters clear dirty tables and help Ah Boy carry orders to tables. Without them, click dirty tables yourself.</p>`;
}
function stallRows(s) {
  const st = s.catalog.stalls, slots = s.stalls.slots;
  return slots.map((cur, i) => {
    if (i >= s.stalls.unlocked) return `<div class="line"><span>Slot ${i + 1}</span><span class="q"><small>Buy “Fourth stall slot” in Upgrades</small></span></div>`;
    const opts = [`<option value="">— empty —</option>`].concat(Object.entries(st).map(([k, v]) =>
      `<option value="${k}" ${k === cur ? "selected" : ""} ${k !== cur && slots.includes(k) ? "disabled" : ""}>${esc(v.name)} · rent ${money(v.rent)}/day</option>`));
    return `<div class="line"><span>Slot ${i + 1}</span><span class="q"><select data-slot="${i}" aria-label="Stall in slot ${i + 1}">${opts.join("")}</select></span></div>`;
  }).join("") + `<p class="hint">Stalls pay rent every night, plus a cut of every dish your customers order from them. Popular stalls bring more customers.</p>`;
}
function shopTabs(s) {
  const body = { Stock: () => stockRows(s, true), Prices: () => priceRows(s), Upgrades: () => upgradeRows(s),
    Staff: () => staffRows(s), Stalls: () => stallRows(s) }[tab]();
  return `<div class="tabs" role="tablist">${TABS.map((t) => `<button role="tab" data-tab="${t}" aria-selected="${t === tab}" class="${t === tab ? "on" : ""}">${t}</button>`).join("")}</div>
    <div class="tabbody" role="tabpanel">${body}</div>`;
}

function briefing(s) {
  const ev = s.event;
  screen.innerHTML = `<div class="card panel ledger"><h2>Day ${s.day} · Good morning, towkay!</h2>
    <div class="row"><span>${ev ? esc(ev.name) + " — " + esc(ev.blurb || "") : "Fine weather. A normal day at the kopitiam."}</span></div>
    <div class="row"><span>Cash box ${money(s.money)}</span>${stars(s.reputation)}</div>
    <div id="calendar-slot"></div>
    ${shopTabs(s)}
    <div class="actions"><button class="btn" id="btn-start">Open shop (6:00 AM)</button>${s.money < 500 ? '<button class="btn ghost" data-borrow="1000">Borrow $10 from Ah Long</button>' : ""}</div></div>`;
  emit("calendar", s);
}

function ledger(s) {
  const L = s.ledger;
  const row = (a, b, cls = "") => `<div class="row ${cls}"><span>${a}</span><span>${b}</span></div>`;
  const sp = L.spoiled || {};
  const award = s.milestone === "kopitiam_of_the_year" ? `<div class="award">🏆 Kopitiam of the Year! The whole neighbourhood is talking about your shop. Tomorrow is a celebration day!</div>` : "";
  screen.innerHTML = `<div class="card panel ledger"><h2>Day ${s.day} ledger</h2>${award}
    <div class="cols"><div><h3>Takings</h3>
      ${row(`Sales (${L.items} items)`, money(L.sales))}${row("Tips", money(L.tips))}
      ${L.income ? row(L.dishes ? `Stall rent + cut of ${L.dishes} hawker dish${L.dishes === 1 ? "" : "es"}` : "Stall rent", money(L.income)) : ""}
      ${row("Waiter wages", "−" + money(L.wages), "negv")}${L.fines ? row("Fines", "−" + money(L.fines), "negv") : ""}
      ${L.loan_repaid ? row("Paid Ah Long", "−" + money(L.loan_repaid), "negv") : ""}
      ${row("Profit", money(L.profit), L.profit >= 0 ? "pos" : "negv")}
      ${row("Happy customers", L.served)}${row("Angry customers", L.angry, L.angry ? "negv" : "")}
      ${row("Wasted ingredients", money(L.wastage))}
      ${sp.ice || sp.bread ? row("Overnight", `${sp.ice ? sp.ice + " ice melted" : ""}${sp.ice && sp.bread ? " · " : ""}${sp.bread ? sp.bread + " bread went stale" : ""}`, "negv") : ""}
      ${row("Reputation", `${L.rep_change >= 0 ? "+" : ""}${L.rep_change.toFixed(2)} → ${stars(L.reputation)}`, L.rep_change >= 0 ? "pos" : "negv")}
      ${row("Cash box", money(s.money))}${s.loan ? row("Loan owed", money(s.loan), "negv") : ""}
    </div><div><h3>Get ready for tomorrow</h3>${shopTabs(s)}</div></div>
    <div id="calendar-slot"></div>
    <div class="actions"><button class="btn" id="btn-next">Open shop tomorrow</button>
      <button class="btn ghost" data-borrow="1000">Borrow $10 from Ah Long</button></div></div>`;
  emit("calendar", s);
}

function paused() {
  screen.innerHTML = `<div class="title-card"><div class="paused">Paused</div><div class="actions"><button class="btn" id="btn-resume">Resume (P)</button></div></div>`;
}

// Shrink the ledger/briefing card to fit the window (no scrolling), whatever tab is open.
function fitCard() {
  const c = screen.querySelector(".card");
  if (!c) return;
  c.style.zoom = "";
  const h = c.getBoundingClientRect().height;
  if (h > innerHeight - 24) c.style.zoom = String(Math.max(0.5, (innerHeight - 24) / h));
}
addEventListener("resize", fitCard);

let drawKey = "";
on("snapshot", render);
function render(s) {
  window.__hjk.uiReady = true;
  if (mode === "title" && !s.phase) return;
  const entering = s.phase !== lastPhase;
  lastPhase = s.phase;
  if (s.phase === "open") {
    if (s.paused && mode !== "paused") { mode = "paused"; paused(); }
    else if (!s.paused && mode !== "open") { mode = "open"; screen.innerHTML = ""; }
    return;
  }
  const key = JSON.stringify([s.phase, s.day, s.money, s.stock, s.prices, s.loan, s.helper_count, s.upgrades, s.stalls, s.reputation, tab]);
  if (!entering && key === drawKey) return;
  drawKey = key;
  const focus = document.activeElement?.dataset;
  const fkey = focus && (focus.buy ? `[data-buy="${focus.buy}"][data-n="${focus.n}"]` : focus.price ? `[data-price="${focus.price}"][data-d="${focus.d}"]`
    : focus.tab ? `[data-tab="${focus.tab}"]` : focus.slot ? `[data-slot="${focus.slot}"]` : focus.k ? `[data-k="${focus.k}"]` : null);
  mode = s.phase;
  if (s.phase === "briefing") { briefing(s); if (entering) emit("save"); }
  if (s.phase === "ledger") ledger(s);
  fitCard();
  if (fkey) screen.querySelector(fkey)?.focus();
}

screen.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const s = window.__hjk.last;
  let r = null;
  if (b.dataset.tab) { tab = b.dataset.tab; emit("redraw"); return; }
  if (b.dataset.buy) r = act({ type: "buy_stock", item: b.dataset.buy, qty: Number(b.dataset.n) });
  else if (b.dataset.price) r = act({ type: "set_price", key: b.dataset.price, cents: s.prices[b.dataset.price] + Number(b.dataset.d) });
  else if (b.dataset.borrow) { r = act({ type: "borrow", cents: Number(b.dataset.borrow) }); if (r.ok) toast("Ah Long lent you $10. Pay back with 10% interest!"); }
  else if (b.id === "btn-resume") r = act({ type: "pause", value: false });
  else if (b.dataset.act) r = act(JSON.parse(b.dataset.act));
  if (r) { emit("sfx", r.ok ? "coin" : "wrong"); if (!r.ok) toast(ERR[r.error] || r.error); }
});

screen.addEventListener("change", (e) => {
  const sel = e.target.closest("select[data-slot]");
  if (!sel) return;
  const r = act({ type: "rent_stall", slot: Number(sel.dataset.slot), stall: sel.value || null });
  if (!r.ok) toast(ERR[r.error] || r.error);
});
on("redraw", () => { const s = window.__hjk.last; if (s) { drawKey = ""; render(s); } });

addEventListener("keydown", (e) => {
  const s = window.__hjk.last;
  if (!s || e.repeat) return;
  if ((e.key === "c" || e.key === "C") && s.phase === "open" && !s.paused && !e.ctrlKey && !e.metaKey) {
    const t = s.tables.find((x) => x.dirty && !x.party.length);
    if (!t) return toast("No dirty tables.");
    const r = act({ type: "clear_table", table_id: t.id });
    if (r.ok) { toast(`Towkay goes to clear table ${t.id + 1}…`); emit("sfx", "clear"); }
    else toast(r.error === "towkay_busy" ? "Towkay is already busy." : r.error);
    return;
  }
  if (e.key === "p" || e.key === "P" || (e.key === "Escape" && s.phase === "open")) {
    if (s.phase === "open") act({ type: "pause", value: !s.paused });
  }
});

// Click a dirty table in the 3D scene to clear it yourself.
let down = null;
$("scene").addEventListener("pointerdown", (e) => (down = { x: e.clientX, y: e.clientY }));
$("scene").addEventListener("pointerup", (e) => {
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
  const s = window.__hjk.last;
  if (!s || s.phase !== "open") return;
  const id = pickTable(e.clientX, e.clientY);
  if (id == null) return;
  if (!s.tables[id]?.dirty) return toast("That table is clean.");
  const r = act({ type: "clear_table", table_id: id });
  if (!r.ok) toast(r.error === "towkay_busy" ? "Towkay is already busy." : r.error === "not_dirty" ? "Customers still sitting there." : r.error);
  else { toast("Towkay goes to clear the table…"); emit("sfx", "clear"); }
});
