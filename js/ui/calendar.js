// Week calendar on the briefing/ledger: today + tomorrow known, later days a mystery.
import { on } from "../bus.js";

on("calendar", (s) => {
  const slot = document.getElementById("calendar-slot");
  if (!slot || !s.calendar) return;
  slot.className = "calendar";
  slot.innerHTML = s.calendar.map((d) => {
    const ev = d.event, today = d.day === s.day;
    const badge = !d.known ? '<span class="cal-q">?</span>'
      : ev ? `<span class="cal-ev" style="background:${ev.color}">${ev.name}</span>` : '<span class="cal-none">Normal day</span>';
    return `<div class="cal-day${today ? " today" : ""}"><b>${d.month} ${d.dom}</b>${badge}</div>`;
  }).join("");
});
