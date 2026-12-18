// End-to-end smoke test: boot, play a fast day, reach the ledger, no page errors.
import { launch, startServer, openPage, check } from "./lib.mjs";

function parseLingo(text) {
  const t = text.toLowerCase();
  return {
    base: t.startsWith("yuan yang") ? "yuanyang" : t.split(/[\s-]/)[0],
    milk: /-o\b/.test(t) ? "none" : /-c\b|\bsi\b/.test(t) ? "evaporated" : "condensed",
    sugar: t.includes("siew dai") ? "less" : t.includes("ga dai") ? "more" : t.includes("kosong") ? "none" : "normal",
    temp: t.includes("peng") ? "iced" : "hot",
  };
}

const server = await startServer();
const browser = await launch();
let failed = false;
try {
  console.log("case: full fast day");
  {
    const { page, errors } = await openPage(browser, `${server.url}/?speed=60&event=${process.env.HJK_EVENT || ""}`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    await page.click("#btn-new");
    await page.waitForFunction(() => window.__hjk.last?.phase === "briefing", null, { timeout: 30000 });
    check(true, "briefing reached");
    await page.click("#btn-start");
    await page.waitForFunction(() => window.__hjk.last?.phase === "open", null, { timeout: 10000 });
    check(true, "shop opened");
    await page.waitForFunction(() => window.__hjk.scene.debugCounts().customers > 0, null, { timeout: 30000 });
    check(true, "customers appear in the 3D scene");
    await page.waitForFunction(() => window.__hjk.audio.state() === "running", null, { timeout: 5000 });
    check(true, "audio running after click");
    await page.waitForFunction(() => window.__hjk.audio.currentMood() === window.__hjk.audio.wantMood(), null, { timeout: 3000 });
    check(true, "music follows the game mood (" + (await page.evaluate(() => window.__hjk.audio.currentMood())) + ")");
    await page.waitForFunction(() => window.__hjk.last?.phase === "ledger", null, { timeout: 90000 });
    check(true, "ledger reached");
    check(await page.isVisible("#btn-next"), "ledger screen shown");
    await page.click("#btn-next");
    await page.waitForFunction(() => window.__hjk.last?.phase === "briefing" && window.__hjk.last.day === 2, null, { timeout: 10000 });
    check(true, "day 2 briefing");
    await page.waitForTimeout(300);
    await page.reload();
    await page.waitForSelector("#btn-continue", { timeout: 120000 });
    await page.click("#btn-continue");
    await page.waitForFunction(() => window.__hjk.last?.day === 2, null, { timeout: 10000 });
    check(true, "continue restores day 2");
    check(errors.length === 0, "no page errors " + JSON.stringify(errors));
    await page.close();
  }
  console.log("case: bot brews through the UI");
  {
    const { page, errors } = await openPage(browser, `${server.url}/?speed=1`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    await page.click("#btn-new");
    await page.click("#btn-start");
    await page.waitForFunction(() => window.__hjk.last.orders.some((o) => o.item === "drink"), null, { timeout: 60000 });
    check((await page.$$(".ticket")).length >= 1, "ticket on the rail");
    const o = await page.evaluate(() => window.__hjk.last.orders.find((x) => x.item === "drink"));
    await page.click(`.ticket[data-id="${o.id}"]`);
    const d = parseLingo(o.text);
    for (const k of ["base", "milk", "sugar", "temp"]) {
      const sel = `#brew .chips[data-k=${k}] .chip[data-v=${d[k]}]`;
      if (await page.$(sel)) await page.click(sel);
    }
    const band = 0.55 + ((o.id * 13) % 17) / 100;
    const box = await (await page.$("#btn-pour")).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(band * 1600);
    await page.mouse.up();
    await page.waitForFunction(() => window.__hjk.fx.includes("served_ok"), null, { timeout: 3000 });
    check(true, `served "${o.text}" through the brew panel`);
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
