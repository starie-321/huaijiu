// Shared state for the first-person drinks counter: what is in the cup, the food on the grill and in
// the egg pot, and the rules that turn a real pour into an order the engine understands.

// Pour rates in "cups per second" while a pot or can is held over the cup.
export const RATE = { kopi: 0.42, teh: 0.42, milo: 0.42, condensed: 0.2, evaporated: 0.2 };
export const LINE = 0.86;            // the fill line inside the cup
export const BAND = [0.76, 0.96];    // anywhere in here is a perfect fill
export const SPILL = 1.04;           // above this it overflows
export const MILK_MIN = 0.05;        // a splash smaller than this does not count as milk
export const BASES = ["kopi", "teh", "milo"];
export const MILKS = ["condensed", "evaporated"];
export const GRILL = { gold: [3.8, 5.8], burnt: 9 };   // real seconds on the grill
export const EGG = { good: [5.0, 7.5], over: 10 };     // real seconds in the pot

export const cup = { kopi: 0, teh: 0, milo: 0, condensed: 0, evaporated: 0, sugar: 0, ice: false, forId: null };
export const food = {
  kaya_toast: { stage: "idle", t0: 0, done: 0 },   // idle -> grill -> plated -> ready
  soft_eggs: { stage: "idle", t0: 0, done: 0 },    // idle -> cook -> bowl -> ready
  mooncake: { stage: "idle" },                     // idle -> ready
};
// pouring: the pot/can being poured; fly: a sugar spoon or ice cube on its way to the cup;
// status/hint/off: label text, hint highlights and unavailable items for the counter view.
export const live = { pouring: null, fly: null, status: {}, hint: new Set(), off: new Set(), mooncake: false, view: "counter" };

export const level = (c = cup) => c.kopi + c.teh + c.milo + c.condensed + c.evaporated;
export const baseTotal = (c = cup) => c.kopi + c.teh + c.milo;
export const isEmpty = (c = cup) => level(c) < 0.01 && !c.sugar && !c.ice;
export function resetCup() { Object.assign(cup, { kopi: 0, teh: 0, milo: 0, condensed: 0, evaporated: 0, sugar: 0, ice: false, forId: null }); }
export function resetFood(kind) { food[kind] = kind === "mooncake" ? { stage: "idle" } : { stage: "idle", t0: 0, done: 0 }; }

// What the player actually made, as an engine drink plus a quality score and any notes.
export function classify(c = cup) {
  const b = baseTotal(c);
  if (b < 0.15) return { drink: null, quality: 0, notes: ["pour kopi, teh or Milo first"] };
  const notes = [];
  let base;
  if (c.milo >= c.kopi && c.milo >= c.teh) base = "milo";
  else if (c.kopi > 0.08 && c.teh > 0.08 && Math.min(c.kopi, c.teh) / Math.max(c.kopi, c.teh) >= 0.3) base = "yuanyang";
  else base = c.kopi >= c.teh ? "kopi" : "teh";
  let milk = "none";
  const cm = c.condensed >= MILK_MIN, em = c.evaporated >= MILK_MIN;
  if (cm && em) { milk = c.condensed >= c.evaporated ? "condensed" : "evaporated"; notes.push("two kinds of milk"); }
  else if (cm) milk = "condensed";
  else if (em) milk = "evaporated";
  if (base === "milo" || base === "yuanyang") milk = "condensed"; // always made with condensed milk
  const sugar = ["none", "less", "normal", "more"][Math.min(3, c.sugar)];
  const temp = c.ice ? "iced" : "hot";
  const lv = level(c);
  let q = 1;
  if (lv > SPILL) { q = 0.35; notes.push("spilled over"); }
  else if (lv < BAND[0]) { q = Math.max(0.25, 1 - (BAND[0] - lv) * 2.5); notes.push("not full"); }
  else if (lv > BAND[1]) q = 0.85;
  if (notes.includes("two kinds of milk")) q *= 0.8;
  return { drink: { base, milk, sugar, temp }, quality: Math.round(q * 100) / 100, notes };
}

export function foodQuality(kind) {
  const f = food[kind];
  if (kind === "kaya_toast") {
    const t = f.done;
    if (t >= GRILL.burnt) return 0.1;
    if (t < GRILL.gold[0]) return Math.max(0.2, 1 - (GRILL.gold[0] - t) * 0.22);
    if (t > GRILL.gold[1]) return Math.max(0.15, 1 - (t - GRILL.gold[1]) * 0.28);
    return 1;
  }
  if (kind === "soft_eggs") {
    const t = f.done;
    if (t < EGG.good[0]) return Math.max(0.2, 1 - (EGG.good[0] - t) * 0.2);
    if (t > EGG.good[1]) return Math.max(0.25, 1 - (t - EGG.good[1]) * 0.25);
    return 1;
  }
  return 1;
}

// Plain-words description of the cup, for the readout above the counter.
export function describe(c = cup) {
  if (isEmpty(c)) return "Empty cup";
  const parts = [];
  const b = BASES.filter((k) => c[k] > 0.02);
  parts.push(b.length ? b.map((k) => ({ kopi: "Kopi", teh: "Teh", milo: "Milo" }[k])).join(" + ") : "No base yet");
  const m = MILKS.filter((k) => c[k] >= MILK_MIN);
  parts.push(m.length ? m.map((k) => (k === "condensed" ? "condensed milk" : "evaporated milk")).join(" + ") : "no milk");
  parts.push(c.sugar ? `${c.sugar} spoon${c.sugar > 1 ? "s" : ""} sugar` : "no sugar");
  parts.push(c.ice ? "iced" : "hot");
  return parts.join(" · ");
}
