// Small shared UI helpers.
export const $ = (id) => document.getElementById(id);
export const money = (c) => (c < 0 ? "−$" : "$") + (Math.abs(c) / 100).toFixed(2);
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
export const stars = (rep) => `<span class="stars" aria-label="${rep.toFixed(1)} of 5 stars">☆☆☆☆☆<i style="width:${(rep / 5) * 100}%">★★★★★</i></span>`;
export const patColor = (p) => (p > 0.5 ? "#3a9b6b" : p > 0.3 ? "#e9a10f" : "#d7322b");
