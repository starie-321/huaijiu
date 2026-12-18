// Speech bubbles anchored above customers' heads.
import { on } from "../bus.js";
import { $, esc } from "./util.js";
import { anchor } from "../scene/index.js";

const root = $("bubbles");
const live = [];
const pick = (a, n) => a[Math.abs(n) % a.length];
const WRONG = ["Aiyo, I said {w} leh!", "Wrong lah, towkay! {w}!", "Eh, this one not mine. {w}!"];
const ANGRY = ["Wait so long! Never mind lah.", "Slow like tortoise!", "I go other kopitiam!"];
const HAPPY = ["Shiok!", "Wah, nice kopi!", "Thank you, towkay!", "Very nice!"];
const SOLD = ["What, finish already?", "Nothing left ah?"];

export function say(customerId, text, { name = "", angry = false, secs = 2.6 } = {}) {
  const el = document.createElement("div");
  el.className = "bubble" + (angry ? " angry" : "");
  el.innerHTML = (name ? `<small>${esc(name)}</small>` : "") + esc(text);
  root.append(el);
  const b = { el, id: customerId, until: performance.now() + secs * 1000 };
  live.push(b);
  place(b);
}
function place(b) {
  const p = anchor(b.id);
  if (!p) { b.el.style.display = "none"; return; }
  b.el.style.display = "";
  b.el.style.left = `${p.x}px`;
  b.el.style.top = `${p.y}px`;
}

let names = new Map();
on("snapshot", (s) => {
  for (const c of s.customers) names.set(c.id, c.name);
  for (const f of s.fx || []) {
    const n = names.get(f.customer_id ?? f.id) || "";
    if (f.type === "served_wrong") say(f.customer_id, pick(WRONG, f.order_id).replace("{w}", f.wanted), { name: n, angry: true });
    else if (f.type === "customer_left_angry" && f.id % 2 === 0) say(f.id, pick(ANGRY, f.id), { name: n, angry: true });
    else if (f.type === "served_ok" && f.order_id % 3 === 0) say(f.customer_id, pick(HAPPY, f.order_id), { name: n });
    else if (f.type === "sold_out") say(f.id, pick(SOLD, f.id), { name: n, angry: true });
    else if (f.type === "say") say(f.customer_id, f.text, { name: f.name || n, secs: 3.5 });
  }
  if (names.size > 400) names = new Map([...names].slice(-200));
});
on("frame", () => {
  const now = performance.now();
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    if (now > b.until) { b.el.remove(); live.splice(i, 1); } else place(b);
  }
});
