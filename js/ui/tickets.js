// Order ticket rail. Clicking a ticket selects that order in the brew panel.
import { on, emit } from "../bus.js";
import { $, esc, patColor } from "./util.js";

const rail = $("rail");
const els = new Map();
export const sel = { id: null };

export function select(id) {
  sel.id = id;
  for (const [oid, el] of els) el.classList.toggle("sel", oid === id);
  emit("selected", id);
}

on("snapshot", (s) => {
  rail.hidden = s.phase !== "open";
  if (rail.hidden) return;
  const live = new Set(s.orders.map((o) => o.id));
  for (const [id, el] of els) if (!live.has(id)) { el.remove(); els.delete(id); }
  s.orders.forEach((o, i) => {
    let el = els.get(o.id);
    if (!el) {
      el = document.createElement("button");
      el.className = "ticket";
      el.style.setProperty("--r", `${((o.id * 37) % 5) - 2}deg`);
      el.dataset.id = o.id;
      el.innerHTML = `<div class="who">${esc(o.name)}${o.table != null ? " · T" + (o.table + 1) : ""}</div><div class="ord">${esc(o.text)}</div><div class="pat"><i></i></div>`;
      rail.append(el);
      els.set(o.id, el);
    }
    const bar = el.querySelector(".pat i");
    bar.style.width = `${Math.round(o.patience * 100)}%`;
    bar.style.background = patColor(o.patience);
  });
  if (sel.id == null || !live.has(sel.id)) select(s.orders.length ? s.orders[0].id : null);
});
rail.addEventListener("click", (e) => {
  const t = e.target.closest(".ticket");
  if (t) select(Number(t.dataset.id));
});
