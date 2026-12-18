// Audio module: starts on the first click, follows the game mood, plays fx, settings dialog.
import { on } from "../bus.js";
import { Music } from "./music.js";
import { Sfx } from "./sfx.js";
import { loadSettings, writeSettings } from "../storage.js";

const settings = loadSettings();
let ctx = null, music = null, sfx = null, musicGain = null, sfxGain = null, wantMood = "ledger";
const hjk = window.__hjk;
hjk.muted = settings.muted;

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  musicGain.gain.setTargetAtTime(settings.muted ? 0 : settings.music * 0.8, t, 0.1);
  sfxGain.gain.setTargetAtTime(settings.muted ? 0 : settings.sfx, t, 0.1);
  hjk.muted = settings.muted;
}

function init() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const master = ctx.createDynamicsCompressor();
  master.threshold.value = -10; master.ratio.value = 4;
  master.connect(ctx.destination);
  musicGain = ctx.createGain(); sfxGain = ctx.createGain();
  musicGain.connect(master); sfxGain.connect(master);
  music = new Music(ctx, musicGain);
  sfx = new Sfx(ctx, sfxGain);
  applyVolumes();
  music.setMood(wantMood);
  if (ctx.state === "suspended") ctx.resume();
}
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, init, { capture: true });

function moodFor(s) {
  if (s.phase === "ledger") return "ledger";
  if (s.phase === "briefing") return "morning";
  if (s.event && s.event.music) return s.event.music;
  if (s.upgrades && s.upgrades.includes("radio") && s.mood !== "rush") return "radio";
  return s.mood;
}

const FX = { served_wrong: "wrong", customer_arrived: "door", table_cleared: "clear",
  lion_dance: "lion", inspector_result: "gong", reporter_flash: "camera", milestone: "fanfare" };
on("snapshot", (s) => {
  wantMood = moodFor(s);
  if (!ctx) return;
  music.setMood(wantMood);
  for (const f of s.fx || []) if (FX[f.type]) sfx.play(FX[f.type]);
  const ev = s.event || {};
  sfx.setAmbience({ open: s.phase === "open" && !s.paused, customers: s.customers.length, rain: ev.weather === "rain", fansOff: !!ev.fans_off });
});
on("delivered", (d) => { if (sfx && d.ok) sfx.play(d.kind === "dish" ? "clear" : "coin"); }); // cha-ching when it reaches the table
on("sfx", (name) => {
  if (!sfx) return;
  if (name === "pour-start") sfx.startPour();
  else if (name === "pour-stop") sfx.stopPour();
  else sfx.play(name);
});

hjk.audio = { state: () => (ctx ? ctx.state : "none"), currentMood: () => music?.curName || null, wantMood: () => wantMood };

// ---- settings dialog
function dialog() {
  let el = document.getElementById("settings");
  if (el) { el.remove(); return; }
  el = document.createElement("div");
  el.id = "settings";
  el.className = "panel";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Sound settings");
  el.innerHTML = `<h3>Sound</h3>
    <label for="vol-music">Music</label><input id="vol-music" type="range" min="0" max="1" step="0.05" value="${settings.music}">
    <label for="vol-sfx">Effects</label><input id="vol-sfx" type="range" min="0" max="1" step="0.05" value="${settings.sfx}">
    <label class="mute"><input id="vol-mute" type="checkbox" ${settings.muted ? "checked" : ""}> Mute all (M)</label>
    <button class="btn" id="settings-close">Done</button>`;
  document.getElementById("ui").append(el);
  el.addEventListener("input", () => {
    settings.music = Number(el.querySelector("#vol-music").value);
    settings.sfx = Number(el.querySelector("#vol-sfx").value);
    settings.muted = el.querySelector("#vol-mute").checked;
    writeSettings(settings); applyVolumes();
  });
  el.querySelector("#settings-close").onclick = () => el.remove();
  el.querySelector("#vol-music").focus();
}
on("settings", dialog);
addEventListener("keydown", (e) => {
  if (e.key !== "m" && e.key !== "M") return;
  if (e.target.closest?.("input[type=text],textarea")) return;
  settings.muted = !settings.muted;
  writeSettings(settings); applyVolumes();
  const box = document.getElementById("vol-mute");
  if (box) box.checked = settings.muted;
});
