// Renders 10s of every music loop offline and checks it is neither silent nor clipping.
import { launch, startServer, check } from "./lib.mjs";
const server = await startServer();
const browser = await launch();
let failed = false;
try {
  const page = await browser.newPage();
  await page.goto(`${server.url}/tests/e2e/blank.html`);
  const res = await page.evaluate(async () => {
    const m = await import("/js/audio/music.js");
    const out = {};
    for (const name of Object.keys(m.LOOPS)) out[name] = await m.renderOffline(name, 10);
    return out;
  });
  for (const [name, { peak, rms }] of Object.entries(res)) {
    console.log(`  ${name}: peak ${peak.toFixed(3)} rms ${rms.toFixed(4)}`);
    check(peak < 0.95, `${name} does not clip`);
    check(rms > 0.005, `${name} is audible`);
  }
} catch (e) { failed = true; console.error(e.message); }
await browser.close(); server.stop();
console.log(failed ? "FAIL" : "PASS");
process.exit(failed ? 1 : 0);
