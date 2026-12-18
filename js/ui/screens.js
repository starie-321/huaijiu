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
const ERR = { not_enough_money: "Not enough money!", loan_limit: "The Ah Long won't lend you more.", out_of_range: "Price out of range." };
let lastPhase = null, mode = null;

export function showTitle(hasSave) {
  mode = "title";
  screen.innerHTML = `<div class="card panel title-card"><h2>懷舊咖啡店</h2><div class="sub">Huai Jiu Kopitiam</div>
    <p>You are the towkay. Brew the kopi, keep the uncles happy, and keep the shop running.</p>
    <div class="actions">${hasSave ? '<button class="btn alt" id="btn-continue">Continue</button>' : ""}
    <button class="btn" id="btn-new">New game</button></div>
    <p style="font-size:13px">Click anywhere to start the music · Space to pour · P to pause</p></div>`;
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
function extraTabs(s) {
  const parts = [];
  emit("ledger-extra", { s, parts });
  return parts.join("");
}

function briefing(s) {
  const ev = s.event;
  screen.innerHTML = `<div class="card panel ledger"><h2>Day ${s.day} · Good morning, towkay!</h2>
    <div class="row"><span>${ev ? esc(ev.name) + " — " + esc(ev.blurb || "") : "Fine weather. A normal day at the kopitiam."}</span></div>
    <div class="row"><span>Cash box ${money(s.money)}</span>${stars(s.reputation)}</div>
    <div id="calendar-slot"></div>
    <div class="cols"><div><h3>Stock</h3>${stockRows(s, true)}</div>
      <div><h3>Staff</h3><div class="line"><span>Helpers</span><b>${s.helper_count}</b></div>${extraTabs(s)}</div></div>
    <div class="actions"><button class="btn" id="btn-start">Open shop (6:00 AM)</button>${s.money < 500 ? '<button class="btn ghost" data-borrow="1000">Borrow $10 from Ah Long</button>' : ""}</div></div>`;
  emit("calendar", s);
}

function ledger(s) {
  const L = s.ledger;
  const row = (a, b, cls = "") => `<div class="row ${cls}"><span>${a}</span><span>${b}</span></div>`;
  screen.innerHTML = `<div class="card panel ledger"><h2>Day ${s.day} ledger</h2>
    <div class="cols"><div><h3>Takings</h3>
      ${row(`Sales (${L.items} items)`, money(L.sales))}${row("Tips", money(L.tips))}
      ${L.income ? row("Stall rent", money(L.income)) : ""}
      ${row("Helper wages", "−" + money(L.wages), "negv")}${L.fines ? row("Fines", "−" + money(L.fines), "negv") : ""}
      ${L.loan_repaid ? row("Paid Ah Long", "−" + money(L.loan_repaid), "negv") : ""}
      ${row("Profit", money(L.profit), L.profit >= 0 ? "pos" : "negv")}
      ${row("Happy customers", L.served)}${row("Angry customers", L.angry, L.angry ? "negv" : "")}
      ${row("Wasted ingredients", money(L.wastage))}
      ${row("Reputation", `${L.rep_change >= 0 ? "+" : ""}${L.rep_change.toFixed(2)} → ${stars(L.reputation)}`, L.rep_change >= 0 ? "pos" : "negv")}
      ${row("Cash box", money(s.money))}${s.loan ? row("Loan owed", money(s.loan), "negv") : ""}
      <h3 style="margin-top:10px">Prices</h3>${priceRows(s)}
    </div><div><h3>Buy stock for tomorrow</h3>${stockRows(s, true)}${extraTabs(s)}</div></div>
    <div id="calendar-slot"></div>
    <div class="actions"><button class="btn" id="btn-next">Open shop tomorrow</button>
      <button class="btn ghost" data-borrow="1000">Borrow $10 from Ah Long</button></div></div>`;
  emit("calendar", s);
}

function paused() {
  screen.innerHTML = `<div class="title-card"><div class="paused">Paused</div><div class="actions"><button class="btn" id="btn-resume">Resume (P)</button></div></div>`;
}

let drawKey = "";
on("snapshot", (s) => {
  window.__hjk.uiReady = true;
  if (mode === "title" && !s.phase) return;
  const entering = s.phase !== lastPhase;
  lastPhase = s.phase;
  if (s.phase === "open") {
    if (s.paused && mode !== "paused") { mode = "paused"; paused(); }
    else if (!s.paused && mode !== "open") { mode = "open"; screen.innerHTML = ""; }
    return;
  }
  const key = JSON.stringify([s.phase, s.day, s.money, s.stock, s.prices, s.loan, s.helper_count, s.upgrades, s.stalls]);
  if (!entering && key === drawKey) return;
  drawKey = key;
  const focus = document.activeElement?.dataset;
  const fkey = focus && (focus.buy ? `[data-buy="${focus.buy}"][data-n="${focus.n}"]` : focus.price ? `[data-price="${focus.price}"][data-d="${focus.d}"]` : null);
  mode = s.phase;
  if (s.phase === "briefing") { briefing(s); if (entering) emit("save"); }
  if (s.phase === "ledger") ledger(s);
  if (fkey) screen.querySelector(fkey)?.focus();
});

screen.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const s = window.__hjk.last;
  let r = null;
  if (b.dataset.buy) r = act({ type: "buy_stock", item: b.dataset.buy, qty: Number(b.dataset.n) });
  else if (b.dataset.price) r = act({ type: "set_price", key: b.dataset.price, cents: s.prices[b.dataset.price] + Number(b.dataset.d) });
  else if (b.dataset.borrow) { r = act({ type: "borrow", cents: Number(b.dataset.borrow) }); if (r.ok) toast("Ah Long lent you $10. Pay back with 10% interest!"); }
  else if (b.id === "btn-resume") r = act({ type: "pause", value: false });
  else if (b.dataset.act) r = act(JSON.parse(b.dataset.act));
  if (r) { emit("sfx", r.ok ? "coin" : "wrong"); if (!r.ok) toast(ERR[r.error] || r.error); }
});

addEventListener("keydown", (e) => {
  const s = window.__hjk.last;
  if (!s || e.repeat) return;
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
