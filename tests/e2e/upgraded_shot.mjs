// Screenshot a fully upgraded shop and the ledger tabs: node tests/e2e/upgraded_shot.mjs SAVE.json OUTDIR
import fs from "node:fs";
import { launch, startServer, openPage, check } from "./lib.mjs";
const [SAVE, OUT] = process.argv.slice(2);
const save = fs.readFileSync(SAVE, "utf8").trim();
const server = await startServer();
const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript((s) => localStorage.setItem("hjk-save-v1", s), save);
  await page.goto(`${server.url}/?speed=20`);
  await page.waitForSelector("#btn-continue", { timeout: 120000 });
  await page.click("#btn-continue");
  await page.waitForSelector('[data-tab="Upgrades"]');
  await page.click('[data-tab="Upgrades"]');
  await page.screenshot({ path: `${OUT}/briefing-upgrades.png` });
  await page.click('[data-tab="Stalls"]');
  await page.screenshot({ path: `${OUT}/briefing-stalls.png` });
  await page.click("#btn-start");
  await page.waitForFunction(() => window.__hjk.last?.minute > 560, null, { timeout: 120000 });
  await page.evaluate(() => window.__hjk.act({ type: "pause" }));
  await page.waitForTimeout(800);
  await page.evaluate(() => { document.getElementById("screen").style.display = "none"; });
  await page.screenshot({ path: `${OUT}/upgraded-shop.png` });
  const s = await page.evaluate(() => window.__hjk.last);
  check(s.tables.length === 8 && s.upgrades.length === 9, "8 tables, 9 upgrades");
  check(errors.length === 0, "no page errors " + errors.join(" | "));
} finally { await browser.close(); server.stop(); }
