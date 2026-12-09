// probe-phase5c.mjs — minimal heap/leak probe (Chromium, swiftshader).
// Fresh browser, 2 mount/unmount cycles of the character viewer only.
// Saves after every leg so a renderer crash still leaves evidence.
// Usage: node probe-phase5c.mjs <baseUrl> <outPrefix> [variant]
import { chromium, webkit } from "playwright-core";
import { writeFileSync } from "node:fs";

const base = process.argv[2];
const outPrefix = process.argv[3];
const variant = process.argv[4] || "chromium-iphone";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isWebkit = variant.startsWith("webkit");
const isIphone = variant.includes("iphone");
const browserType = isWebkit ? webkit : chromium;
const browser = await browserType.launch({
  headless: true,
  args: isWebkit ? [] : ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
});
const context = await browser.newContext({
  viewport: isIphone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
  deviceScaleFactor: isIphone ? 3 : 1,
  isMobile: isIphone,
  hasTouch: isIphone,
  ignoreHTTPSErrors: true,
});
await context.addInitScript(() => {
  try { window.localStorage.setItem("s2s.session.v1", JSON.stringify({ email: "qa@studio.demo", name: "qa" })); } catch (e) {}
});
const page = await context.newPage();
const pageErrors = [];
const crashes = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 300)));
page.on("crash", () => crashes.push("page-crash"));
const legs = [];
function save() { try { writeFileSync(`${outPrefix}.partial.json`, JSON.stringify({ variant, base, legs, pageErrors, crashes }, null, 2)); } catch {} }
async function heap(label) {
  const h = await page.evaluate(() => ({
    usedJSHeapSizeMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    totalJSHeapSizeMB: performance.memory ? Math.round(performance.memory.totalJSHeapSize / 1048576) : null,
    canvases: document.querySelectorAll("canvas").length,
  }));
  legs.push({ leg: label, ...h });
  save();
}
try {
  await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(3000);
  await page.goto(`${base}/movies/demo-four-gitas/characters`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(6000);
  await heap("characters-1-mounted");
  await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(3000);
  await heap("movies-after-1");
  await page.goto(`${base}/movies/demo-four-gitas/characters`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(6000);
  await heap("characters-2-mounted");
  await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(3000);
  await heap("movies-after-2");
} catch (e) {
  legs.push({ leg: "ERROR", error: String(e).slice(0, 300) });
  save();
}
writeFileSync(`${outPrefix}.json`, JSON.stringify({ variant, base, legs, pageErrors, crashes }, null, 2));
console.log(JSON.stringify({ variant, legs, pageErrors: pageErrors.length, crashes }, null, 2));
await browser.close();
