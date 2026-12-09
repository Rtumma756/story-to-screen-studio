// probe-phase4.mjs — Phase 4 verification probe (Playwright).
// Adapted from docs/phase2/probe-hero.mjs (same WebKit build v2388).
//
// What it checks, on a local `next start` build:
//   1. /movies/demo-four-gitas/characters — the Reel viewer mounts
//      (data-viewer-tier), clip buttons switch clips, the transform
//      toggle flips director -> camera, camera + lighting presets
//      respond, and the five Gita characters render the honest
//      "3D model not yet built" reference state (no canvas).
//   2. /movies/demo-four-gitas/storyboard — the CinematicScenePreview
//      mounts, the camera-move preview runs, the scene picker switches.
//   3. / (landing) — "Create Your Film" plays the cinematic overlay
//      and lands on /new (reduced motion: navigates at once, no overlay).
//
// Variants:
//   webkit-iphone        — webkit, iPhone viewport 390x844, DPR 3, touch
//   webkit-desktop       — webkit, 1280x900 (control)
//   webkit-mm-reduce     — webkit desktop + prefers-reduced-motion reduce
//                          (expect poster-reduced-motion, no canvas, no GLB)
//   webkit-webgl-blocked — webkit desktop + getContext stubbed null
//                          (expect poster-failed, designed 2D fallback)
//   chromium-iphone      — chromium control, iPhone viewport (expect canvas)
//
// Usage: node probe-phase4.mjs <baseUrl> <outPrefix> [variant] [waitMs]
// Env: PWCORE — path to playwright-core (default: ../phase2/node_modules).
import { chromium, webkit } from "playwright-core";
import { writeFileSync } from "node:fs";

const base = process.argv[2];
const outPrefix = process.argv[3];
const variant = process.argv[4] || "webkit-iphone";
const waitMs = parseInt(process.argv[5] || "60000", 10);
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
// Demo sign-in: the pages read localStorage s2s.session.v1.
await context.addInitScript(() => {
  try {
    window.localStorage.setItem("s2s.session.v1", JSON.stringify({ email: "qa@studio.demo", name: "qa" }));
  } catch (e) {}
});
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

const samples = [];
async function sample(label) {
  const s = { t: Date.now() - t0, label };
  try {
    s.state = await page.evaluate(() => {
      const viewer = (name) => {
        const el = document.querySelector(`[data-viewer="${name}"]`);
        if (!el) return null;
        const stage = el.querySelector("[data-viewer-tier]");
        return {
          present: true,
          tier: stage?.getAttribute("data-viewer-tier") || null,
          canvas: !!el.querySelector("canvas"),
          viewerState: el.querySelector("[data-viewer-state]")?.getAttribute("data-viewer-state") || null,
        };
      };
      const refs = [...document.querySelectorAll('[data-viewer="character-reference"]')].map((el) => ({
        name: el.querySelector("h2")?.textContent || null,
        pill: el.querySelector(".pill")?.textContent || null,
        canvas: !!el.querySelector("canvas"),
      }));
      const overlay = !!document.querySelector(".cinematic-overlay");
      return {
        url: location.pathname,
        characterViewer: viewer("character-viewer"),
        sceneViewer: viewer("scene-viewer"),
        referenceCards: refs,
        previewCard: !!document.querySelector("[data-cinematic-preview]"),
        overlay,
        h1: document.querySelector("h1")?.textContent?.trim().slice(0, 120) || null,
        reduceMotionAttr: document.documentElement.dataset.reduceMotion ?? null,
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        overflowX: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
  } catch (e) {
    s.state = { error: String(e).slice(0, 300) };
  }
  samples.push(s);
  return s;
}

async function clickText(selector, text) {
  const el = await page.$(selector);
  if (!el) return false;
  const found = await page.evaluate(
    (args) => {
      const [sel, txt] = args;
      const els = [...document.querySelectorAll(sel)];
      const hit = els.find((n) => (n.textContent || "").includes(txt) && !n.disabled);
      if (hit) { hit.click(); return true; }
      return false;
    },
    [selector, text],
  );
  return found;
}

// --- 1. Character Studio -------------------------------------------------
// Visit /movies first: the demo project is seeded there (readProjects
// is empty until ensureSeeded runs), so a fresh-context deep link
// would redirect to /movies — pre-existing behaviour, not Phase 4.
await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
await page.goto(`${base}/movies/demo-four-gitas/characters`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
await page.evaluate(() => {
  document.querySelector('[data-viewer="character-viewer"]')?.scrollIntoView({ block: "center" });
});
await sleep(5000);
await sample("characters-5s");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-characters-5s.png` });
await sleep(10000);
await sample("characters-15s");
// Play the Transform clip, then check the form flips.
await clickText(".viewer-card .chip", "Transform");
await sleep(4500);
await sample("characters-after-transform-clip");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-characters-transformed.png` });
// Camera preset + lighting preset.
await clickText(".viewer-card .chip", "Close-up");
await clickText(".viewer-card .chip", "Golden hour");
await sleep(2500);
await sample("characters-after-presets");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-characters-presets.png` });

// --- 2. Storyboard + scene preview ---------------------------------------
await page.goto(`${base}/movies/demo-four-gitas/storyboard`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
await page.evaluate(() => {
  document.querySelector("[data-cinematic-preview]")?.scrollIntoView({ block: "center" });
});
await sleep(5000);
await sample("storyboard-5s");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-storyboard-5s.png` });
await clickText("[data-cinematic-preview] .btn", "Preview camera move");
await sleep(4000);
await sample("storyboard-move-playing");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-storyboard-move.png` });
await clickText("[data-cinematic-preview] .chip", "Scene 2");
await sleep(3000);
await sample("storyboard-scene2");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-storyboard-scene2.png` });

// --- 3. Landing transition ------------------------------------------------
await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const ctaClicked = await page.evaluate(() => {
  const a = [...document.querySelectorAll(".hero-ctas a")].find((n) => (n.textContent || "").includes("Create Your Film"));
  if (!a) return false;
  a.click();
  return true;
});
await sleep(300);
await sample("landing-overlay-300ms");
await sleep(1500);
await sample("landing-after-transition");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-landing-transition.png` });

const remaining = waitMs - (Date.now() - t0);
if (remaining > 5000) await sleep(Math.min(remaining, 15000));
await sample("final");
await page.screenshot({ timeout: 120000, path: `${outPrefix}-final.png` });

const result = {
  variant, base, waitMs, ctaClicked,
  samples, requests, pageErrors,
  consoleErrors: consoleMsgs.filter((m) => m.type === "error"),
  consoleWarnings: consoleMsgs.filter((m) => m.type === "warning").slice(0, 10),
};
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
const last = samples[samples.length - 1];
console.log(JSON.stringify({
  variant,
  ctaClicked,
  characterTier: samples.find((s) => s.label === "characters-15s")?.state?.characterViewer,
  referenceCards: samples.find((s) => s.label === "characters-15s")?.state?.referenceCards,
  sceneTier: samples.find((s) => s.label === "storyboard-5s")?.state?.sceneViewer,
  afterTransitionUrl: samples.find((s) => s.label === "landing-after-transition")?.state?.url,
  overlaySeen: samples.find((s) => s.label === "landing-overlay-300ms")?.state?.overlay,
  pageErrors: pageErrors.length,
  consoleErrors: result.consoleErrors.length,
  glb200: requests.some((r) => r.kind === "res" && r.url.includes("director.glb") && r.status === 200),
  overflowXAny: samples.some((s) => s.state?.overflowX),
}, null, 2));
await browser.close();
