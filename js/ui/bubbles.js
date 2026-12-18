// Speech bubbles anchored above customers' heads. Reactions to an order wait until a waiter has
// actually set it on the table, and stay up long enough to read.
import { on } from "../bus.js";
import { $, esc } from "./util.js";
import { anchor } from "../scene/index.js";

const root = $("bubbles");
const live = [];
const MAX_LIVE = 7;
const pick = (a, n) => a[Math.abs(n) % a.length];
const WRONG = ["Aiyo, I said {w} leh!", "Wrong lah, towkay! {w}!", "Eh, this one not mine. {w}!"];
const ANGRY = ["Wait so long! Never mind lah.", "Slow like tortoise!", "I go other kopitiam!"];
const GREAT = { drink: ["Shiok!", "Wah, power kopi!", "Just nice!", "Thank you, towkay!"], food: ["Wah, nice!", "Shiok ah!", "Just like last time!", "Very nice!"] };
const OK = { drink: ["OK lah.", "Can, can.", "Not bad."], food: ["Can eat lah.", "OK lah.", "Hmm, not bad."] };
const MEH = { drink: ["Hmm… so-so only.", "Eh, a bit off leh."], food: ["Aiyo, a bit burnt…", "Hmm, not so nice."] };
const DISH = { chicken_rice: "chicken rice", char_kway_teow: "char kway teow", popiah: "popiah", satay: "satay" };
const SOLD = ["What, finish already?", "Nothing left ah?"];

export function say(customerId, text, { name = "", angry = false, secs = 4.5, emote = "" } = {}) {
  while (live.length >= MAX_LIVE) live.shift().el.remove();
  const el = document.createElement("div");
  el.className = "bubble" + (angry ? " angry" : "") + (emote ? " has-emote" : "");
  el.innerHTML = (emote ? `<span class="emote">${emote}</span>` : "") + (name ? `<small>${esc(name)}</small>` : "") + esc(text);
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
    if (f.type === "served_wrong") say(f.customer_id, pick(WRONG, f.order_id).replace("{w}", f.wanted), { name: n, angry: true, emote: "💢" });
    else if (f.type === "customer_left_angry") say(f.id, pick(ANGRY, f.id), { name: n, angry: true, emote: "💢" });
    else if (f.type === "sold_out") say(f.id, pick(SOLD, f.id), { name: n, angry: true, emote: "😟" });
    else if (f.type === "say") say(f.customer_id, f.text, { name: f.name || n, secs: 5 });
    else if (f.type === "dish_ordered") say(f.customer_id, `One ${DISH[f.stall] || "plate"}, please!`, { name: n, secs: 3, emote: "🍽" });
  }
  if (names.size > 400) names = new Map([...names].slice(-200));
});
// The order reached the table: now the customer reacts.
on("delivered", (d) => {
  if (!d.ok) return;
  const n = names.get(d.customer_id) || "";
  if (d.kind === "dish") return say(d.customer_id, `Wah, ${DISH[d.item] || "makan"} here!`, { name: n, emote: "😋" });
  const k = d.kind === "food" ? "food" : "drink";
  const sc = d.score ?? 1;
  if (sc >= 0.8) say(d.customer_id, pick(GREAT[k], d.order_id), { name: n, emote: "❤️" });
  else if (sc >= 0.5) say(d.customer_id, pick(OK[k], d.order_id), { name: n, emote: "👍" });
  else say(d.customer_id, pick(MEH[k], d.order_id), { name: n, emote: "😕" });
});
on("frame", () => {
  const now = performance.now();
  for (let i = live.length - 1; i >= 0; i--) {
    const b = live[i];
    if (now > b.until) { b.el.remove(); live.splice(i, 1); } else place(b);
  }
  // nudge overlapping bubbles upwards so each one stays readable
  const shown = live.filter((b) => b.el.style.display !== "none").map((b) => ({ b, r: b.el.getBoundingClientRect() }));
  shown.sort((x, y) => y.r.bottom - x.r.bottom);
  for (let i = 1; i < shown.length; i++) {
    const me = shown[i];
    for (let j = 0; j < i; j++) {
      const o = shown[j].r;
      if (me.r.left < o.right && me.r.right > o.left && me.r.bottom > o.top - 6 && me.r.top < o.bottom) {
        const dy = me.r.bottom - (o.top - 6);
        me.b.el.style.top = `${parseFloat(me.b.el.style.top) - dy}px`;
        me.r = me.b.el.getBoundingClientRect();
      }
    }
  }
});
