// Saves resume where the player left: morning purchases, mid-day, ledger. node tests/e2e/resume.mjs
import { launch, startServer, openPage, check } from "./lib.mjs";
const server = await startServer();
const browser = await launch();
let ok = true;
try {
  const { page, errors } = await openPage(browser, `${server.url}/?speed=30&seed=3`);
  const cont = async () => { await page.reload(); await page.waitForSelector("#btn-continue", { timeout: 120000 }); await page.click("#btn-continue"); };
  await page.waitForSelector("#btn-new", { timeout: 120000 });
  await page.click("#btn-new");
  await page.waitForSelector('[data-buy="ice"][data-n="20"]');
  const ice0 = await page.evaluate(() => window.__hjk.last.stock.ice);
  await page.click('[data-buy="ice"][data-n="20"]');
  await cont();
  await page.waitForFunction(() => window.__hjk.last?.phase === "briefing");
  check(await page.evaluate(() => window.__hjk.last.stock.ice) === ice0 + 20, "morning purchase kept after reload");

  await page.click("#btn-start");
  await page.waitForFunction(() => window.__hjk.last.minute > 600, null, { timeout: 120000 });
  await page.waitForTimeout(5500); // let an autosave happen
  const before = await page.evaluate(() => ({ m: window.__hjk.last.minute, c: window.__hjk.last.customers.length }));
  await cont();
  await page.waitForFunction(() => window.__hjk.last?.phase === "open");
  const after = await page.evaluate(() => ({ m: window.__hjk.last.minute, c: window.__hjk.last.customers.length, p: window.__hjk.last.paused }));
  check(after.p && after.m >= before.m - 0.01 && after.m < 1080, `mid-day reload resumes paused at ${Math.round(after.m)} (was ${Math.round(before.m)})`);
  check(after.c > 0, "customers still in the shop after reload");

  await page.evaluate(() => window.__hjk.act({ type: "pause", value: false }));
  await page.waitForFunction(() => window.__hjk.last.phase === "ledger", null, { timeout: 120000 });
  await cont();
  await page.waitForFunction(() => window.__hjk.last?.phase === "ledger");
  check(await page.isVisible("#btn-next"), "ledger reload resumes at the ledger");
  check(errors.length === 0, "no page errors " + errors.join(" | "));
} catch (e) { ok = false; console.log(String(e)); }
finally { await browser.close(); server.stop(); }
console.log(ok ? "PASS" : "FAIL");
process.exit(ok ? 0 : 1);
