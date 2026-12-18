// Screenshot each event day at a key minute: node tests/e2e/event_shots.mjs OUTDIR
import { launch, startServer, openPage, check } from "./lib.mjs";
const OUT = process.argv[2] || "/tmp";
const EV = { cny: 610, rain: 700, inspector: 0, reporter: 630, fourd: 520, booking: 770, outage: 800, midautumn: 700, lion_dance: 0 };
const server = await startServer();
const browser = await launch();
let failed = false;
try {
  for (const [id, minute] of Object.entries(EV)) {
    if (id === "lion_dance") continue;
    const { page, errors } = await openPage(browser, `${server.url}/?event=${id}&speed=60&seed=3`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    await page.click("#btn-new");
    await page.click("#btn-start");
    const target = minute || 900;
    await page.waitForFunction((m) => {
      const s = window.__hjk.last; if (!s) return false;
      if (s.event?.visitor) return true;
      return s.minute >= m;
    }, target, { timeout: 120000 });
    await page.evaluate(() => window.__hjk.act({ type: "pause" }));
    await page.waitForTimeout(1200);
    await page.evaluate(() => { document.getElementById("screen").style.display = "none"; });
    await page.screenshot({ path: `${OUT}/event-${id}.png` });
    const ev = await page.evaluate(() => window.__hjk.last.event);
    check(ev && ev.id === id, `${id} active (visitor=${ev?.visitor || "-"}) errors=${errors.length}`);
    if (errors.length) { console.log(errors.join("\n")); failed = true; }
    await page.close();
  }
} finally { await browser.close(); server.stop(); }
process.exit(failed ? 1 : 0);
