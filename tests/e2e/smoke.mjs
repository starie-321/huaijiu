// End-to-end smoke test: boot, play a fast day, reach the ledger, no page errors.
import { launch, startServer, openPage, check } from "./lib.mjs";

const server = await startServer();
const browser = await launch();
let failed = false;
try {
  console.log("case: full fast day");
  {
    const { page, errors } = await openPage(browser, `${server.url}/?speed=60`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    await page.click("#btn-new");
    await page.waitForFunction(() => window.__hjk.last?.phase === "briefing", null, { timeout: 30000 });
    check(true, "briefing reached");
    await page.click("#btn-start");
    await page.waitForFunction(() => window.__hjk.last?.phase === "open", null, { timeout: 10000 });
    check(true, "shop opened");
    await page.waitForFunction(() => window.__hjk.scene.debugCounts().customers > 0, null, { timeout: 30000 });
    check(true, "customers appear in the 3D scene");
    await page.waitForFunction(() => window.__hjk.last?.phase === "ledger", null, { timeout: 90000 });
    check(true, "ledger reached");
    check(errors.length === 0, "no page errors " + JSON.stringify(errors));
    await page.close();
  }
  console.log("case: CDN failure shows retry");
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.route(/pyodide/, (r) => r.abort());
    await page.goto(`${server.url}/`);
    await page.waitForSelector("#boot-error:not([hidden])", { timeout: 30000 });
    check(await page.isVisible("#boot-retry"), "retry button visible");
    await ctx.close();
  }
  console.log("case: corrupt save starts fresh");
  {
    const ctx = await browser.newContext();
    await ctx.addInitScript(() => localStorage.setItem("hjk-save-v1", "{broken"));
    const page = await ctx.newPage();
    await page.goto(`${server.url}/`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    check(!(await page.$("#btn-continue")), "no Continue for corrupt save");
    check((await page.textContent("#toasts")).includes("could not be loaded"), "notice shown");
    await ctx.close();
  }
} catch (e) {
  failed = true;
  console.error(e.message);
} finally {
  await browser.close();
  server.stop();
}
console.log(failed ? "FAIL" : "PASS");
process.exit(failed ? 1 : 0);
