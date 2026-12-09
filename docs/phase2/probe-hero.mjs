// probe-hero.mjs — Phase 2 hero verification probe (Playwright).
// Adapted from the AURI fix4 probe pattern (same WebKit build v2388).
//
// Variants:
//   webkit-iphone        — webkit, iPhone viewport 390x844, DPR 3, touch
//   webkit-desktop       — webkit, 1280x900 (control)
//   webkit-mm-reduce     — webkit desktop + prefers-reduced-motion reduce
//                          (expect poster-reduced-motion, no canvas, no GLB)
//   webkit-webgl-blocked — webkit desktop + getContext stubbed null
//                          (expect poster-failed, designed 2D fallback)
//   chromium-iphone      — chromium control, iPhone viewport (expect canvas)
//   chromium-desktop     — chromium control, 1280x900
//
// Usage: node probe-hero.mjs <url> <outPrefix> [variant] [waitMs]
// Env: PWCORE — path to playwright-core (default: the AURI fix4 copy).
import { chromium, webkit } from "playwright-core";
import { writeFileSync } from "node:fs";

const url = process.argv[2];
const outPrefix = process.argv[3];
const variant = process.argv[4] || "webkit-iphone";
const waitMs = parseInt(process.argv[5] || "90000", 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isWebkit = variant.startsWith("webkit");
const isIphone = variant.includes("iphone");
const browserType = isWebkit ? webkit : chromium;
const launchOpts = {
  headless: true,
  args: isWebkit ? [] : ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
};

const browser = await browserType.launch(launchOpts);
const context = await browser.newContext({
  viewport: isIphone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
  deviceScaleFactor: isIphone ? 3 : 1,
  isMobile: isIphone,
  hasTouch: isIphone,
  userAgent: isIphone
    ? "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1"
    : undefined,
  reducedMotion: variant === "webkit-mm-reduce" ? "reduce" : "no-preference",
  ignoreHTTPSErrors: true,
});
if (variant === "webkit-webgl-blocked") {
  await context.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
      return orig.call(this, type, ...rest);
    };
  });
}
const page = await context.newPage();

const t0 = Date.now();
const consoleMsgs = [];
const pageErrors = [];
const requests = [];
page.on("console", (m) => {
  consoleMsgs.push({ t: Date.now() - t0, type: m.type(), text: m.text().slice(0, 500) });
});
page.on("pageerror", (e) => pageErrors.push({ t: Date.now() - t0, text: String(e).slice(0, 500) }));
page.on("request", (r) => {
  const u = r.url();
  if (u.includes("/hero3d/") || u.includes("/draco/") || u.includes("_next/static")) {
    requests.push({ t: Date.now() - t0, kind: "req", url: u.slice(-110) });
  }
});
page.on("response", (r) => {
  const u = r.url();
  if (u.includes("/hero3d/") || u.includes("/draco/")) {
    requests.push({ t: Date.now() - t0, kind: "res", url: u.slice(-110), status: r.status() });
  }
});
page.on("requestfailed", (r) => {
  requests.push({ t: Date.now() - t0, kind: "FAILED", url: r.url().slice(-110), error: r.failure()?.errorText });
});

async function sample(label) {
  const s = { t: Date.now() - t0, label };
  try {
    s.state = await page.evaluate(() => {
      const stage = document.querySelector("[data-hero3d-tier]");
      const canvas = document.querySelector(".hero3d-stage canvas");
      const h1 = document.querySelector(".hero-dark h1");
      const test2d = (() => {
        try {
          const c = document.createElement("canvas");
          const gl2 = c.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
          return { webgl2_exact: !!gl2, renderer: gl2 ? gl2.getParameter(gl2.RENDERER) : null };
        } catch (e) { return { error: String(e).slice(0, 200) }; }
      })();
      return {
        tier: stage?.getAttribute("data-hero3d-tier") || null,
        form: stage?.getAttribute("data-hero3d-form") || null,
        canvas: !!canvas,
        canvasSize: canvas ? { w: canvas.width, h: canvas.height } : null,
        h1: h1 ? h1.textContent.trim().slice(0, 120) : null,
        reduceMotionAttr: document.documentElement.dataset.reduceMotion ?? null,
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
        ...test2d,
      };
    });
  } catch (e) {
    s.state = { error: String(e).slice(0, 300) };
  }
  samples.push(s);
  return s;
}

const samples = [];
await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(5000);
await sample("5s");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-5s.png` });
await sleep(25000);
await sample("30s");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-30s.png` });
// Click the transform toggle once (if canvas tier) and watch the form flip.
try {
  const btn = await page.$(".hero3d-transform");
  if (btn) {
    await btn.click();
    await sleep(4000);
    await sample("after-toggle");
    await page.screenshot({ timeout: 120000, path: `${outPrefix}-toggled.png` });
  }
} catch (e) {
  samples.push({ t: Date.now() - t0, label: "toggle-error", error: String(e).slice(0, 200) });
}
const remaining = waitMs - (Date.now() - t0);
if (remaining > 5000) await sleep(Math.min(remaining, 30000));
await sample("final");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-final.png` });

const result = {
  variant, url, waitMs,
  samples, requests, pageErrors,
  consoleErrors: consoleMsgs.filter((m) => m.type === "error"),
  consoleWarnings: consoleMsgs.filter((m) => m.type === "warning").slice(0, 10),
};
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({
  variant,
  finalTier: samples[samples.length - 1]?.state?.tier,
  finalForm: samples[samples.length - 1]?.state?.form,
  canvas: samples[samples.length - 1]?.state?.canvas,
  overflowX: samples[samples.length - 1]?.state?.overflowX,
  pageErrors: pageErrors.length,
  consoleErrors: result.consoleErrors.length,
  glb200: requests.some((r) => r.kind === "res" && r.url.includes("director.glb") && r.status === 200),
  draco200: requests.some((r) => r.kind === "res" && r.url.includes("draco_decoder.wasm") && r.status === 200),
}, null, 2));
await browser.close();
