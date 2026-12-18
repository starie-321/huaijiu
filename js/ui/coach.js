// Day 1 onboarding: three coach marks (ticket -> brew panel -> dirty table). Shown once per browser.
import { on } from "../bus.js";
import { loadSettings, writeSettings } from "../storage.js";
import { tableAnchor } from "../scene/index.js";

const STEPS = [
  { id: "ticket", text: "Customers' orders appear here. Click a ticket to choose which order to make." },
  { id: "brew", text: "Pick the base, milk, sugar and temperature from the order, then hold Pour and let go in the green band." },
  { id: "table", text: "This table is dirty! Click it (or press C) to clear it yourself, or let your helper do it." },
];
const tip = document.createElement("div");
tip.id = "coach";
tip.setAttribute("role", "status");
tip.hidden = true;
document.getElementById("ui").append(tip);

let step = loadSettings().coached ? STEPS.length : 0, shownAt = 0;

function finish(all = false) {
  step = all ? STEPS.length : step + 1;
  tip.hidden = true;
  if (step >= STEPS.length) writeSettings({ ...loadSettings(), coached: true });
}
tip.addEventListener("click", (e) => {
  if (e.target.closest("[data-skip]")) finish(true);
  else if (e.target.closest("button")) finish();
});

function place(x, y, below) {
  tip.style.left = `${Math.max(12, Math.min(innerWidth - 292, x - 140))}px`;
  tip.style.top = below ? `${y + 14}px` : "";
  tip.style.bottom = below ? "" : `${innerHeight - y + 14}px`;
  tip.classList.toggle("up", below);
}

on("snapshot", (s) => {
  if (step >= STEPS.length || s.phase !== "open" || s.day !== 1 || s.paused) { tip.hidden = true; return; }
  const st = STEPS[step];
  let x, y, below = true;
  if (st.id === "ticket") {
    const t = document.querySelector("#rail .ticket");
    if (!t) { tip.hidden = true; return; }
    const r = t.getBoundingClientRect(); x = r.left + r.width / 2; y = r.bottom;
  } else if (st.id === "brew") {
    const r = document.getElementById("brew").getBoundingClientRect(); x = r.left + 60; y = r.top; below = false;
  } else {
    const d = s.tables.find((t) => t.dirty && !t.party.length);
    const a = d && tableAnchor(d.id);
    if (!a) { tip.hidden = true; return; }
    x = a.x; y = a.y;
  }
  if (tip.hidden) {
    tip.innerHTML = `<p>${st.text}</p><div class="coach-actions"><button class="btn" data-next>Got it</button><button class="btn ghost" data-skip>Skip tips</button></div>`;
    tip.hidden = false; shownAt = performance.now();
  }
  place(x, y, below);
});
// Doing the thing also advances the coach.
on("selected", () => { if (STEPS[step]?.id === "ticket" && !tip.hidden && performance.now() - shownAt > 400) finish(); });
on("snapshot", (s) => {
  for (const f of s.fx || []) {
    if (f.type === "served_ok" && STEPS[step]?.id === "brew" && !tip.hidden) finish();
    if (f.type === "table_cleared" && STEPS[step]?.id === "table" && !tip.hidden) finish();
  }
});
