// probe-phase5.mjs — Phase 5 verification probe (Playwright).
//
// Checks the Phase 5 fix round + optimization claims on a local
// `next start` build, in a real browser (WebKit + Chromium):
//   1. N1 act split: /story renders Act I/II/III with an even split
//      (7 scenes -> 2 / 3 / 2, not 3 / 1 / 3).
//   2. N2 move notice: moving Scene 2 later names its NEW position
//      (Scene 3) and the title; reload persists the new order; then
//      moves it back so the demo project is left as found.
//   3. BUG-1 regression: signed-out /settings redirects to /signin
//      (and signed-in /settings renders); signed-out /movies also
//      redirects.
//   4. Memory: mount/unmount the character viewer 4x (characters ->
//      /movies -> characters ...); record JS heap + canvas count after
//      each navigation away. A leak shows heap climbing every cycle
//      and/or canvases surviving navigation.
//   5. Lazy 3D totals: sum of .js bytes fetched on first load of
//      /movies (no 3D) vs /characters (viewer mounts, 3D loads).
//   6. 390px overflow: scrollWidth vs innerWidth on all 8 workspaces
//      + /movies + /new + /settings (iPhone viewport).
//
// Usage: node probe-phase5.mjs <baseUrl> <outPrefix> [variant]
//   variant: webkit-iphone (default) | chromium-iphone | webkit-desktop
// Env: PWCORE — path to playwright-core (default: ../phase2/node_modules).
import { chromium, webkit } from "playwright-core";
import { writeFileSync } from "node:fs";

const base = process.argv[2];
const outPrefix = process.argv[3];
const variant = process.argv[4] || "webkit-iphone";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();

const isWebkit = variant.startsWith("webkit");
const isIphone = variant.includes("iphone");
const browserType = isWebkit ? webkit : chromium;
const browser = await browserType.launch({
  headless: true,
  args: isWebkit ? [] : ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const context = await browser.newContext({
  viewport: isIphone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
  deviceScaleFactor: isIphone ? 3 : 1,
  isMobile: isIphone,
  hasTouch: isIphone,
  ignoreHTTPSErrors: true,
});
const page = await context.newPage();
const pageErrors = [];
const consoleErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 400)));
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 400)); });

// JS bytes fetched per navigation (fresh page per leg).
const jsBytes = {};
async function measureJsBytes(label, url) {
  let total = 0; const files = [];
  const onRes = async (r) => {
    const u = r.url();
    if (u.includes(".js") && u.includes("_next/static")) {
      try { const b = await r.body(); total += b.length; files.push(u.split("/").pop() + ":" + b.length); } catch {}
    }
  };
  page.on("response", onRes);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(4000);
  page.off("response", onRes);
  jsBytes[label] = { total, files };
}

// --- 3. BUG-1 regression (signed OUT first) ------------------------------
await page.goto(`${base}/settings`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const signedOutSettings = { url: page.url(), bodyLen: (await page.content()).length, hasSignin: (await page.content()).includes("Sign in") };
await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const signedOutMovies = { url: page.url(), bodyLen: (await page.content()).length };

// Sign in (demo session, same as probe-phase4).
await context.addInitScript(() => {
  try { window.localStorage.setItem("s2s.session.v1", JSON.stringify({ email: "qa@studio.demo", name: "qa" })); } catch (e) {}
});
await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
await page.goto(`${base}/settings`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const signedInSettings = { url: page.url(), bodyLen: (await page.content()).length, hasProviders: (await page.content()).includes("Provider") || (await page.content()).includes("provider") };

// --- 1. Act split ---------------------------------------------------------
await page.goto(`${base}/movies/demo-four-gitas/story`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const acts = await page.evaluate(() => {
  const out = {};
  for (const h of document.querySelectorAll("h3")) {
    const m = (h.textContent || "").match(/^Act (I|II|III)/);
    if (!m) continue;
    let n = 0; let el = h.nextElementSibling;
    while (el && el.tagName === "P") { n++; el = el.nextElementSibling; }
    out[h.textContent.trim()] = n;
  }
  return out;
});

// --- 2. Move notice + persistence ----------------------------------------
await page.goto(`${base}/movies/demo-four-gitas/storyboard`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const beforeOrder = await page.evaluate(() =>
  [...document.querySelectorAll("[id^='scene-'] h2, [id^='scene-'] h3")].map((h) => h.textContent?.trim()).slice(0, 7));
const moveClicked = await page.evaluate(() => {
  const sec = document.querySelector("#scene-2");
  const btn = [...(sec?.querySelectorAll("button") ?? [])].find((b) => (b.textContent || "").includes("Move later") && !b.disabled);
  if (!btn) return false;
  btn.click();
  return true;
});
await sleep(1500);
const notice = await page.evaluate(() => document.querySelector(".notice")?.textContent?.trim() || null);
await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const afterOrder = await page.evaluate(() =>
  [...document.querySelectorAll("[id^='scene-'] h2, [id^='scene-'] h3")].map((h) => h.textContent?.trim()).slice(0, 7));
// Move it back so the demo project is left as found: the moved scene is
// now Scene 3, so click #scene-3's "Move earlier".
const movedBack = await page.evaluate(() => {
  const sec = document.querySelector("#scene-3");
  const btn = [...(sec?.querySelectorAll("button") ?? [])].find((b) => (b.textContent || "").includes("Move earlier") && !b.disabled);
  if (!btn) return false;
  btn.click();
  return true;
});
await sleep(1500);
const noticeBack = await page.evaluate(() => document.querySelector(".notice")?.textContent?.trim() || null);
await page.reload({ waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const restoredOrder = await page.evaluate(() =>
  [...document.querySelectorAll("[id^='scene-'] h2, [id^='scene-'] h3")].map((h) => h.textContent?.trim()).slice(0, 7));

// --- 5. Lazy JS totals -----------------------------------------------------
await measureJsBytes("movies-no3d", `${base}/movies`);
await measureJsBytes("characters-with-viewer", `${base}/movies/demo-four-gitas/characters`);

// --- 7. Phase 4 re-verification (Chromium, no screenshots) -----------------
// Character viewer mounts, transform clip flips the form and holds,
// presets respond; scene preview mounts and the camera-move runs;
// landing transition sweeps then lands on /new; the five Gita
// reference cards stay canvas-free.
async function viewerState(name) {
  return await page.evaluate((n) => {
    const el = document.querySelector(`[data-viewer="${n}"]`);
    if (!el) return null;
    const stage = el.querySelector("[data-viewer-tier]");
    return { tier: stage?.getAttribute("data-viewer-tier") || null, canvas: !!el.querySelector("canvas"),
      viewerState: el.querySelector("[data-viewer-state]")?.getAttribute("data-viewer-state") || null };
  }, name);
}
async function clickText(selector, text) {
  return await page.evaluate((args) => {
    const [sel, txt] = args;
    const els = [...document.querySelectorAll(sel)];
    const hit = els.find((n) => (n.textContent || "").includes(txt) && !n.disabled);
    if (hit) { hit.click(); return true; }
    return false;
  }, [selector, text]);
}
await page.goto(`${base}/movies/demo-four-gitas/characters`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(6000);
const charViewer5s = await viewerState("character-viewer");
const refCards = await page.evaluate(() => [...document.querySelectorAll('[data-viewer="character-reference"]')].map((el) => ({
  name: el.querySelector("h2")?.textContent || null, pill: el.querySelector(".pill")?.textContent || null, canvas: !!el.querySelector("canvas"),
})));
await clickText(".viewer-card .chip", "Transform");
await sleep(4500);
const charViewerTransformed = await viewerState("character-viewer");
await clickText(".viewer-card .chip", "Close-up");
await clickText(".viewer-card .chip", "Golden hour");
await sleep(2000);
const charViewerPresets = await viewerState("character-viewer");
await page.goto(`${base}/movies/demo-four-gitas/storyboard`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(5000);
const sceneViewer5s = await viewerState("scene-viewer");
const moveClicked2 = await clickText("[data-cinematic-preview] .btn", "Preview camera move");
await sleep(3000);
const sceneViewerMove = await viewerState("scene-viewer");
await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const ctaClicked = await page.evaluate(() => {
  const a = [...document.querySelectorAll(".hero-ctas a")].find((n) => (n.textContent || "").includes("Create Your Film"));
  if (!a) return false;
  a.click();
  return true;
});
await sleep(300);
const overlaySeen = await page.evaluate(() => !!document.querySelector(".cinematic-overlay"));
await sleep(2000);
const afterTransitionUrl = page.url();
const phase4 = { charViewer5s, refCards, charViewerTransformed, charViewerPresets, sceneViewer5s, moveClicked2, sceneViewerMove, ctaClicked, overlaySeen, afterTransitionUrl };

// --- 4. Memory: mount/unmount cycles --------------------------------------
async function heap() {
  return await page.evaluate(() => ({
    usedJSHeapSize: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
    canvases: document.querySelectorAll("canvas").length,
    webglContexts: document.querySelectorAll("canvas").length,
  }));
}
const heapTrace = [];
await page.goto(`${base}/movies/demo-four-gitas/characters`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(6000);
heapTrace.push({ leg: "characters-1-mounted", ...(await heap()) });
for (let i = 2; i <= 4; i++) {
  await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(2000);
  heapTrace.push({ leg: `movies-after-${i - 1}`, ...(await heap()) });
  await page.goto(`${base}/movies/demo-four-gitas/characters`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(6000);
  heapTrace.push({ leg: `characters-${i}-mounted`, ...(await heap()) });
}
await page.goto(`${base}/movies`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
heapTrace.push({ leg: "movies-final", ...(await heap()) });

// --- 6. 390px overflow across workspaces -----------------------------------
const overflow = {};
const workspaces = ["", "/story", "/storyboard", "/characters", "/library", "/voices", "/production", "/write", "/review", "/gates"];
for (const w of workspaces) {
  await page.goto(`${base}/movies/demo-four-gitas${w}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(2500);
  overflow[w || "/"] = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  }));
}
for (const w of ["/movies", "/movies/films", "/new", "/settings"]) {
  await page.goto(`${base}${w}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(2000);
  overflow[w] = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  }));
}

const result = {
  variant, base,
  signedOutSettings, signedOutMovies, signedInSettings,
  acts, beforeOrder, moveClicked, notice, afterOrder, movedBack, noticeBack, restoredOrder,
  jsBytes, heapTrace, overflow, phase4,
  pageErrors, consoleErrors,
  elapsedMs: Date.now() - t0,
};
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({
  variant,
  signedOutSettingsUrl: signedOutSettings.url,
  signedInSettingsBody: signedInSettings.bodyLen,
  acts,
  notice, afterOrder, restoredOrder,
  jsBytesMoviesKB: Math.round((jsBytes["movies-no3d"]?.total || 0) / 1024),
  jsBytesCharactersKB: Math.round((jsBytes["characters-with-viewer"]?.total || 0) / 1024),
  heapTrace,
  phase4,
  overflowXAny: Object.values(overflow).some((o) => o.overflowX),
  pageErrors: pageErrors.length,
  consoleErrors: consoleErrors.length,
}, null, 2));
await browser.close();
