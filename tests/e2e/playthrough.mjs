// Plays real days through the UI on every event: brew panel, food, table clearing (scene click + C), pause,
// mute, settings, coach tips, then ledger tabs. node tests/e2e/playthrough.mjs [event...]  ("" = normal day)
import { launch, startServer, check } from "./lib.mjs";

function parseLingo(text) {
  const t = text.toLowerCase();
  return {
    base: t.startsWith("yuan yang") ? "yuanyang" : t.split(/[\s-]/)[0],
    milk: /-o\b/.test(t) ? "none" : /-c\b|\bsi\b/.test(t) ? "evaporated" : "condensed",
    sugar: t.includes("siew dai") ? "less" : t.includes("ga dai") ? "more" : t.includes("kosong") ? "none" : "normal",
    temp: t.includes("peng") ? "iced" : "hot",
  };
}
const FOOD = { "Kaya toast set": ["kaya_toast", 3.0], "Soft-boiled eggs": ["soft_eggs", 4.4], "Mooncake": ["mooncake", 1.2] };
const ARGS = process.argv.slice(2);
const EVENTS = ARGS.length ? ARGS.map((a) => (a === "normal" ? "" : a))
  : ["", "cny", "rain", "inspector", "fourd", "booking", "outage", "reporter", "midautumn", "celebration"];
const SPEED = Number(process.env.HJK_SPEED || 3);
const PLAY_UNTIL = Number(process.env.HJK_UNTIL || 690); // play by hand until 11:30, then fast-forward

const tap = (page, sel) => page.evaluate((q) => { const el = document.querySelector(q); if (!el || el.disabled) return false; el.click(); return true; }, sel);
async function pourFor(page, ms) {
  await page.evaluate(() => document.getElementById("btn-pour").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true })));
  await page.waitForTimeout(ms);
  await page.evaluate(() => window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })));
}
const server = await startServer();
const browser = await launch();
let failed = 0;
for (const ev of EVENTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.stack || e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  const stats = { drinks: 0, food: 0, wrong: 0, clicks: 0, keys: 0, usual: 0, rejected: [] };
  try {
    console.log(`case: ${ev || "normal"} day`);
    await page.goto(`${server.url}/?speed=${SPEED}&seed=7${ev ? "&event=" + ev : ""}`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    await page.click("#btn-new");
    await page.click("#btn-start");
    const s0 = await page.evaluate(() => window.__hjk.last);
    check(!ev || s0.event?.id === ev, `event is ${ev || "none"}`);
    await page.keyboard.press("m"); await page.keyboard.press("m");
    await page.click("#btn-settings"); await page.click("#settings-close");
    await page.keyboard.press("p");
    check(await page.evaluate(() => window.__hjk.last.paused), "P pauses");
    await page.keyboard.press("p");
    let lastClearTry = 0;
    while (true) {
      const s = await page.evaluate(() => window.__hjk.last);
      if (s.phase !== "open") break;
      if (s.minute >= PLAY_UNTIL) {
        await page.evaluate(() => { for (let i = 0; i < 2000; i++) if (window.__hjk.engine.step(1.0).phase !== "open") break; });
        continue;
      }
      await tap(page, "#coach:not([hidden]) [data-next]");
      const f = s.orders.find((o) => FOOD[o.text]);
      if (f) {
        const [kind, secs] = FOOD[f.text];
        const sel = `#brew [data-food="${kind}"]`;
        if (await page.$(`${sel}:not([disabled])`)) {
          const before = await page.evaluate(() => window.__hjk.fx.length);
          await tap(page, sel);
          await page.waitForTimeout(secs * 800);
          await tap(page, sel);
          const fx = await page.evaluate((n) => window.__hjk.fx.slice(n), before);
          if (fx.includes("served_ok")) stats.food++;
        }
      }
      const s2 = await page.evaluate(() => window.__hjk.last);
      if (s2.phase !== "open") break;
      if (s2.orders.some((x) => x.text === "The usual")) stats.usual++;
      const o = s2.orders.find((x) => x.item === "drink" && x.text !== "The usual");
      if (o && await page.$(`.ticket[data-id="${o.id}"]`)) {
        await tap(page, `.ticket[data-id="${o.id}"]`);
        const d = parseLingo(o.text);
        for (const k of ["base", "milk", "sugar", "temp"]) {
          const sel = `#brew .chips[data-k=${k}] .chip[data-v=${d[k]}]:not([disabled])`;
          await tap(page, sel);
        }
        const band = 0.55 + ((o.id * 13) % 17) / 100;
        const pour = await page.$("#btn-pour:not([disabled])");
        const stillThere = await page.evaluate((id) => window.__hjk.last.orders.some((x) => x.id === id), o.id);
        if (pour && stillThere) {
          const before = await page.evaluate(() => window.__hjk.fx.length);
          await pourFor(page, band * 1600 / (s2.pour_speed || 1));
          await page.waitForTimeout(60);
          const fx = await page.evaluate((n) => window.__hjk.fx.slice(n), before);
          if (fx.includes("served_ok")) stats.drinks++;
          else if (fx.includes("served_wrong")) { stats.wrong++; stats.rejected.push(o.text); }
        }
      }
      // clear a dirty table: alternate a click on the 3D table and the C key
      const s3 = await page.evaluate(() => window.__hjk.last);
      const dirty = s3.tables.find((t) => t.dirty && !t.party.length);
      if (dirty && !s3.towkay_busy && Date.now() - lastClearTry > 2500) {
        lastClearTry = Date.now();
        if ((stats.clicks + stats.keys) % 2 === 0) {
          const a = await page.evaluate((id) => window.__hjk.scene.tableAnchor(id), dirty.id);
          const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [a.x, a.y + 20]);
          if (top === "CANVAS") {
            await page.mouse.click(a.x, a.y + 20);
            await page.waitForTimeout(50);
            if (await page.evaluate(() => window.__hjk.last.towkay_busy > 0)) stats.clicks++;
          } else { await page.keyboard.press("c"); stats.keys++; }
        } else { await page.keyboard.press("c"); stats.keys++; }
      }
    }
    await page.waitForSelector("#btn-next", { timeout: 30000 });
    const L = await page.evaluate(() => window.__hjk.last.ledger);
    console.log(`   drinks ${stats.drinks}, food ${stats.food}, wrong ${stats.wrong}, table clicks ${stats.clicks}, C ${stats.keys}, usual seen ${stats.usual}; ledger happy ${L.served} angry ${L.angry} profit $${L.profit / 100}`);
    check(stats.drinks > 5, "served drinks through the panel");
    check(stats.wrong === 0, `no wrong drinks from correct lingo (${stats.rejected.slice(0, 5).join(", ")})`);
    for (const t of ["Prices", "Upgrades", "Staff", "Stalls", "Stock"]) await page.click(`[data-tab="${t}"]`);
    await page.click('[data-tab="Staff"]');
    const h0 = await page.evaluate(() => window.__hjk.last.helper_count);
    await page.click('[data-k="hire"]');
    check(await page.evaluate(() => window.__hjk.last.helper_count) === h0 + 1, "hire from the Staff tab");
    await page.click('[data-tab="Stalls"]');
    await page.selectOption('select[data-slot="2"]', "");
    check(await page.evaluate(() => window.__hjk.last.stalls.slots[2]) === null, "vacate a stall slot");
    await page.click('[data-tab="Stock"]');
    await page.click('[data-buy="ice"][data-n="20"]');
    await page.click("#btn-next");
    await page.waitForFunction(() => window.__hjk.last.phase === "briefing" && window.__hjk.last.day === 2);
    check(true, "day 2 briefing");
    check(errors.length === 0, "no page errors\n" + errors.join("\n"));
  } catch (e) {
    failed++;
    console.log("  FAIL", String(e).slice(0, 800));
    if (errors.length) console.log(errors.join("\n").slice(0, 2000));
  }
  await page.close();
}
await browser.close(); server.stop();
console.log(failed ? `FAIL (${failed})` : "PASS");
process.exit(failed ? 1 : 0);
