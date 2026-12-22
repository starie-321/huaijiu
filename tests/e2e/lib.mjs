// Shared helpers for e2e checks: static server + browser page.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
export const { chromium } = require("playwright");
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export async function freePort() {
  return new Promise((res) => {
    const s = net.createServer();
    s.listen(0, () => { const p = s.address().port; s.close(() => res(p)); });
  });
}

export async function startServer() {
  const port = await freePort();
  const proc = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: ROOT, stdio: "ignore" });
  for (let i = 0; i < 50; i++) {
    try { await fetch(`http://127.0.0.1:${port}/`); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  return { url: `http://127.0.0.1:${port}`, stop: () => proc.kill() };
}

export async function openPage(browser, url, { viewport = { width: 1440, height: 860 } } = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url);
  return { page, errors };
}

export const launch = () => chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });

export function check(cond, msg) {
  if (!cond) throw new Error("CHECK FAILED: " + msg);
  console.log("  ok -", msg);
}

// ---- first-person counter helpers: make a drink the way a player does
const POUR_KEY = { kopi: "1", teh: "2", milo: "3", condensed: "4", evaporated: "5" };
const cupNow = (page) => page.evaluate(() => ({ ...window.__hjk.prep.cup }));
// Hold a pot/can (mouse on the 3D item, or its number key) until the cup holds `amount` of it.
export async function pourTo(page, id, amount, how = "mouse") {
  if ((await cupNow(page))[id] >= amount - 0.02) return;
  let p = null;
  if (how === "mouse") {
    p = await page.evaluate((i) => window.__hjk.scene.counter.screenOf(i), id);
    await page.mouse.move(p.x, p.y); await page.mouse.down();
  } else await page.keyboard.down(POUR_KEY[id]);
  const t0 = Date.now();
  while (Date.now() - t0 < 15000 && (await cupNow(page))[id] < amount - 0.02) await page.waitForTimeout(15);
  if (how === "mouse") await page.mouse.up(); else await page.keyboard.up(POUR_KEY[id]);
  await page.waitForFunction(() => !window.__hjk.prep.live.pouring);
}
export async function tapItem(page, id) {
  const p = await page.evaluate((i) => window.__hjk.scene.counter.screenOf(i), id);
  await page.mouse.click(p.x, p.y);
}
// Make drink `d` ({base, milk, sugar, temp}) at the counter: milk first, then the base to the line,
// sugar spoons, ice. how: "mouse" or "key".
export async function makeDrink(page, d, how = "mouse") {
  const r = await page.evaluate((dd) => window.__hjk.prep.recipe(dd), d);
  for (const id of ["condensed", "evaporated", "kopi", "teh", "milo"]) if (r[id] > 0) await pourTo(page, id, r[id], how);
  for (let i = 0; i < r.sugar; i++) {
    const n = (await cupNow(page)).sugar;
    if (how === "mouse") await tapItem(page, "sugar"); else await page.keyboard.press("s");
    await page.waitForFunction((k) => window.__hjk.prep.cup.sugar > k, n, { timeout: 4000 });
  }
  if (r.ice) {
    if (how === "mouse") await tapItem(page, "ice"); else await page.keyboard.press("i");
    await page.waitForFunction(() => window.__hjk.prep.cup.ice, null, { timeout: 4000 });
  }
}
