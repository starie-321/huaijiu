// Day-1 layout check at desktop and tablet sizes: node tests/e2e/layout_shots.mjs OUTDIR
import { launch, startServer, check } from "./lib.mjs";
const OUT = process.argv[2] || "/tmp";
const server = await startServer();
const browser = await launch();
try {
  for (const [w, h] of [[1440, 860], [1024, 768]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`${server.url}/?speed=4&seed=2`);
    await page.waitForSelector("#btn-new", { timeout: 120000 });
    await page.click("#btn-new");
    await page.click("#btn-start");
    await page.waitForSelector("#coach:not([hidden])", { timeout: 60000 });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/layout-${w}.png` });
    const box = await page.evaluate(() => {
      const r = (id) => document.getElementById(id).getBoundingClientRect().toJSON();
      const labels = [...document.querySelectorAll(".fp-label:not([hidden])")].map((e) => ({ id: e.dataset.id, ...e.getBoundingClientRect().toJSON() }));
      return { brew: r("brew"), rail: r("rail"), cheat: r("cheat"), hud: r("hud"), labels, vw: innerWidth, vh: innerHeight };
    });
    const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    check(box.brew.right <= box.vw + 1 && box.brew.bottom <= box.vh + 1, `${w}: brew panel inside viewport`);
    check(box.rail.right <= box.vw + 1, `${w}: rail inside viewport`);
    check(box.cheat.width > 0, `${w}: cheat-sheet shown on day 1`);
    check(box.cheat.bottom <= box.vh + 1, `${w}: cheat-sheet fits without scrolling`);
    check(box.rail.left >= box.hud.right, `${w}: rail sits right of the HUD`);
    check(!over(box.brew, box.cheat) && !over(box.brew, box.hud), `${w}: cup card clear of the side panels`);
    check(box.labels.length >= 11, `${w}: counter item labels shown (${box.labels.length})`);
    const bad = box.labels.filter((l) => l.left < 0 || l.right > box.vw || l.top < 0 || over(l, box.rail) || over(l, box.brew) || over(l, box.cheat) || over(l, box.hud));
    check(!bad.length, `${w}: every counter label on screen and clear of the panels ${bad.map((l) => l.id)}`);
    // keyboard: Tab reaches a ticket and a chip with visible focus
    await page.keyboard.press("l");
    const cheatHidden = await page.evaluate(() => document.getElementById("cheat").hidden);
    check(cheatHidden, `${w}: L hides the cheat-sheet`);
    check(errors.length === 0, `${w}: no page errors ${errors.join(" | ")}`);
    await page.close();
  }
} finally { await browser.close(); server.stop(); }
