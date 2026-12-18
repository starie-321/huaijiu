// Day 1 onboarding: three coach marks (ticket -> brew panel -> dirty table). Shown once per browser.
import { on } from "../bus.js";
import { loadSettings, writeSettings } from "../storage.js";
import { tableAnchor } from "../scene/index.js";

const STEPS = [
  { id: "ticket", text: "Customers' orders appear here. Click a ticket to choose which order to make." },
  { id: "brew", text: "This is your prep station. Build the drink step by step (base, milk, sugar, hot or iced) to match the order, then press Serve. A waiter carries it to the table." },
  { id: "table", text: "This table is dirty! Click it (or press C) to clear it yourself, or let your helper do it." },
];
const tip = document.createElement("div");
tip.id = "coach";
tip.setAttribute("role", "status");
tip.hidden = true;
document.getElementById("ui").append(tip);

let step = loadSettings().coached ? STEPS.length : 0;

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
  tip.classList.toggle("side", STEPS[step]?.id === "brew");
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
    const r = document.getElementById("brew").getBoundingClientRect(); x = r.left - 160; y = r.top + 120;
  } else {
    const d = s.tables.find((t) => t.dirty && !t.party.length);
    const a = d && tableAnchor(d.id);
    if (!a) { tip.hidden = true; return; }
    x = a.x; y = a.y;
  }
  if (tip.hidden) {
    tip.innerHTML = `<p>${st.text}</p><div class="coach-actions"><button class="btn" data-next>Got it</button><button class="btn ghost" data-skip>Skip tips</button></div>`;
    tip.hidden = false;
  }
  place(x, y, below);
});
// Doing the thing also advances the coach.
document.getElementById("rail").addEventListener("click", (e) => {
  if (e.target.closest(".ticket") && STEPS[step]?.id === "ticket" && !tip.hidden) finish();
});
on("snapshot", (s) => {
  for (const f of s.fx || []) {
    if (f.type === "served_ok" && STEPS[step]?.id === "brew" && !tip.hidden) finish();
    if (f.type === "table_cleared" && STEPS[step]?.id === "table" && !tip.hidden) finish();
  }
});
