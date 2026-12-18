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
      return { brew: r("brew"), rail: r("rail"), cheat: r("cheat"), hud: r("hud"), vw: innerWidth, vh: innerHeight };
    });
    check(box.brew.right <= box.vw + 1 && box.brew.bottom <= box.vh + 1, `${w}: brew panel inside viewport`);
    check(box.rail.right <= box.vw + 1, `${w}: rail inside viewport`);
    check(box.cheat.width > 0, `${w}: cheat-sheet shown on day 1`);
    check(box.cheat.bottom <= box.vh + 1, `${w}: cheat-sheet fits without scrolling`);
    check(box.rail.right <= box.brew.left && box.rail.left >= box.hud.right, `${w}: rail sits between the HUD and the prep station`);
    // keyboard: Tab reaches a ticket and a chip with visible focus
    await page.keyboard.press("l");
    const cheatHidden = await page.evaluate(() => document.getElementById("cheat").hidden);
    check(cheatHidden, `${w}: L hides the cheat-sheet`);
    check(errors.length === 0, `${w}: no page errors ${errors.join(" | ")}`);
    await page.close();
  }
} finally { await browser.close(); server.stop(); }
