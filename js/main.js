// Boot, title screen and the fixed-step game loop.
import { bootEngine } from "./bridge.js";
import * as storage from "./storage.js";
import { on, emit } from "./bus.js";

const params = new URLSearchParams(location.search);
export const SPEED = Math.min(60, Math.max(0.1, Number(params.get("speed")) || 1));
const STEP = SPEED > 1 ? 1.0 : 0.1; // engine clamps to 1.0s per step anyway
const MAX_FRAME = 0.25;

const $ = (id) => document.getElementById(id);
const hjk = (window.__hjk = { engine: null, last: null, speed: SPEED, fx: [] });

export function toast(text) {
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = text;
  $("toasts").append(el);
  setTimeout(() => el.remove(), 2700);
}

// Every module sends actions through here so the latest snapshot is broadcast.
export function act(action) {
  const r = hjk.engine.act(action);
  publish(r.snapshot);
  // keep the save current: morning/ledger purchases, opening the shop, a new day
  if (r.ok && action.type !== "serve" && action.type !== "clear_table") saveNow();
  return r;
}
on("act", (a) => act(a));
hjk.act = act;

function publish(snap) {
  hjk.last = snap;
  if (snap.fx && snap.fx.length) hjk.fx.push(...snap.fx.map((f) => f.type));
  if (hjk.fx.length > 500) hjk.fx.splice(0, hjk.fx.length - 500);
  emit("snapshot", snap);
  autosave(snap);
}

function saveNow() {
  if (hjk.engine && hjk.last) storage.writeSave(hjk.engine.save());
}
on("save", saveNow);
// The engine saves the day in progress too, so leaving the tab or a reload resumes mid-day.
const AUTOSAVE_MS = 5000;
let lastAutosave = 0, lastPhase = null;
function autosave(snap) {
  const now = performance.now();
  const entered = snap.phase !== lastPhase;
  lastPhase = snap.phase;
  if ((entered && snap.phase === "ledger") || (snap.phase === "open" && now - lastAutosave > AUTOSAVE_MS)) {
    lastAutosave = now;
    saveNow();
  }
}
addEventListener("pagehide", saveNow);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); });

let last = performance.now(), acc = 0;
function loop(now) {
  try { tick(now); } catch (e) { console.error("game loop", e); }
  requestAnimationFrame(loop);
}

function tick(now) {
  const frame = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
  last = now;
  if (hjk.engine && hjk.last) {
    acc += frame * SPEED;
    let snap = null;
    const fx = [];
    let guard = 0;
    while (acc >= STEP && guard++ < 120) {
      snap = hjk.engine.step(STEP);
      fx.push(...snap.fx);
      acc -= STEP;
    }
    if (snap) { snap.fx = fx; publish(snap); }
  }
  emit("frame", frame);
}

async function loadModules() {
  // Scene, UI and audio register themselves on the bus.
  await import("./scene/index.js");
  await import("./ui/index.js");
  await import("./audio/index.js");
}

function showTitle(hasSave) {
  emit("title", { hasSave });
  const el = $("screen");
  if (el.childElementCount) return; // UI module drew it
  // fallback (UI module missing)
  el.innerHTML = `<div class="card panel"><h2>Huai Jiu Kopitiam</h2>
    <div class="actions">${hasSave ? '<button class="btn alt" id="btn-continue">Continue</button>' : ""}
    <button class="btn" id="btn-new">New game</button></div></div>`;
}

export function startGame({ cont }) {
  let snap;
  if (cont) {
    const r = hjk.engine.load(storage.loadSave());
    if (r.ok) snap = r.snapshot;
    else { storage.clearSave(); toast("Old save could not be loaded — starting fresh."); }
  }
  if (!snap) snap = hjk.engine.newGame(Number(params.get("seed")) || Math.floor(Math.random() * 1e6), params.get("event") || null);
  $("screen").innerHTML = "";
  publish(snap);
  if (snap.phase === "briefing") saveNow();
}

document.addEventListener("click", (e) => {
  const id = e.target.closest("button")?.id;
  if (id === "btn-new") startGame({ cont: false });
  if (id === "btn-continue") startGame({ cont: true });
  if (id === "btn-start") act({ type: "start_day" });
  if (id === "btn-next") act({ type: "next_day" });
});

// Fallback screens until the UI module provides real ones.
on("snapshot", (s) => {
  if (hjk.uiReady) return;
  const el = $("screen");
  if (s.phase === "briefing" && !$("btn-start")) el.innerHTML = `<div class="card panel"><h2>Day ${s.day}</h2><button class="btn" id="btn-start">Open shop</button></div>`;
  if (s.phase === "ledger" && !$("btn-next")) el.innerHTML = `<div class="card panel"><h2>Day ${s.day} ledger</h2><button class="btn" id="btn-next">Open shop tomorrow</button></div>`;
  if (s.phase === "open" && el.childElementCount) el.innerHTML = "";
});

async function boot() {
  $("boot-retry").onclick = () => location.reload();
  try {
    hjk.engine = await bootEngine((msg) => { $("boot-status").textContent = msg; });
    await loadModules();
  } catch (err) {
    console.warn("boot failed", err);
    $("boot-status").hidden = true;
    $("boot-error").hidden = false;
    const msg = err && err.message ? err.message : String(err);
    const network = /fetch|network|load|import|script|pyodide is not defined|404|failed/i.test(msg);
    $("boot-error").querySelector(".err-msg").textContent =
      `Could not start the kopitiam: ${msg}.${network ? " Check your internet connection." : ""}`;
    return;
  }
  $("boot").hidden = true;
  const save = storage.loadSave();
  let hasSave = false;
  if (save) {
    const probe = hjk.engine.load(save);
    hasSave = !!probe.ok;
    if (!probe.ok) { storage.clearSave(); toast("Old save could not be loaded — starting fresh."); }
  }
  showTitle(hasSave);
  requestAnimationFrame(loop);
}

boot();
