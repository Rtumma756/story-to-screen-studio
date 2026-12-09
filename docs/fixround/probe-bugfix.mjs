// Fix-round probe for Phase 4 QA BUG-2 (camera-form Close-up crops the
// lens) and BUG-3 (WebGL-blocked still fetches director.glb), plus
// regressions (BUG-1, favicon, routes 200, 390px overflow).
// Usage: node docs/fixround/probe-bugfix.mjs <base-url> [local|preview]
// Local runs use no proxy; Preview runs route via the localhost forward
// proxy on 18084 (Chromium rejects the VM egress proxy directly).
import { chromium } from '/home/hatch/workspace/story-to-screen-studio/docs/phase5/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const BASE = process.argv[2];
const MODE = process.argv[3] || 'local';
if (!BASE) { console.error('usage: node probe-bugfix.mjs <base-url> [local|preview]'); process.exit(2); }
const OUTDIR = '/home/hatch/workspace/story-to-screen-studio/docs/fixround';
const OUT = { base: BASE, mode: MODE };
const pageErrors = [];
const consoleErrors = [];
const failedReqs = [];

const launchOpts = {
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
};
if (MODE === 'preview') launchOpts.proxy = { server: 'http://127.0.0.1:18084' };
const browser = await chromium.launch(launchOpts);

const seedSession = async (page) => {
  await page.evaluate(() => {
    window.localStorage.setItem('s2s.session.v1', JSON.stringify({ email: 'fixround-bugfix@test.local', name: 'fixround-bugfix' }));
  });
};

// Scroll the viewer stage fully below the sticky chrome (header 65px +
// nav strip 65px): stage top at viewport y=140, else the model's head
// hides behind the translucent sticky chrome (Phase 4 QA §3.2a).
const revealStage = async (page) => {
  await page.evaluate(() => {
    const stage = document.querySelector('.viewer-stage');
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top - 140);
  });
  await page.waitForTimeout(400);
};
const stageShot = async (page, name) => {
  await revealStage(page);
  const el = page.locator('.viewer-stage').first();
  await el.screenshot({ path: `${OUTDIR}/${name}.png` });
};
const viewerState = async (page) => page.evaluate(() => {
  const stage = document.querySelector('[data-viewer-state]');
  const tierEl = document.querySelector('.viewer-stage');
  return {
    state: stage?.getAttribute('data-viewer-state') || null,
    tier: tierEl?.getAttribute('data-viewer-tier') || null,
    chips: [...document.querySelectorAll('.pill')].map((p) => p.innerText.trim()).slice(0, 6),
  };
});
const clickBtn = async (page, name) => {
  const btn = page.getByRole('button', { name, exact: false }).first();
  await btn.click();
};

// --- 1. Favicon 200 + fresh landing console errors ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('requestfailed', (r) => failedReqs.push(`${r.url()} :: ${r.failure()?.errorText}`));
  page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.url()} :: HTTP ${r.status()}`); });
  const fav = await page.goto(BASE + '/favicon.ico', { waitUntil: 'domcontentloaded', timeout: 60000 });
  OUT.favicon = { status: fav.status(), contentType: fav.headers()['content-type'] || '' };
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(4000);
  OUT.landingConsoleErrors = [...consoleErrors];
  await ctx.close();
}

// --- 2. BUG-2: camera-form Close-up (iPhone 390px) ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await seedSession(page);
  // /movies first: ensureSeeded() creates demo-four-gitas in localStorage;
  // deep-linking to the project before that redirects to /movies.
  await page.goto(BASE + '/movies', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.goto(BASE + '/movies/demo-four-gitas/characters', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(6000);
  // Wait for the canvas tier (GLB loads through swiftshader; can be slow).
  for (let i = 0; i < 20; i++) {
    const s = await viewerState(page);
    if (s.tier === 'canvas') break;
    await page.waitForTimeout(3000);
  }
  OUT.bug2 = { beforeTransform: await viewerState(page) };
  // Transform into a camera, wait for the hold.
  await clickBtn(page, 'Transform into a camera');
  await page.waitForTimeout(4500);
  OUT.bug2.afterTransform = await viewerState(page);
  await stageShot(page, `bugfix-closeup-camera-wide-${MODE}`);
  // Close-up in camera form — the fix: whole lens in frame.
  await clickBtn(page, 'Close-up');
  await page.waitForTimeout(4000);
  OUT.bug2.cameraCloseup = await viewerState(page);
  await stageShot(page, `bugfix-closeup-camera-${MODE}`);
  // Director form Close-up must stay fine.
  await clickBtn(page, 'Transform into a director');
  await page.waitForTimeout(4500);
  OUT.bug2.afterTransformBack = await viewerState(page);
  await clickBtn(page, 'Close-up');
  await page.waitForTimeout(4000);
  OUT.bug2.directorCloseup = await viewerState(page);
  await stageShot(page, `bugfix-closeup-director-${MODE}`);
  // 390px overflow on the characters page.
  OUT.bug2.overflow390 = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  await ctx.close();
}

// --- 3. BUG-3: WebGL-blocked — zero GLB fetches, poster-failed ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  const glbReqs = [];
  page.on('request', (r) => { if (/director\.glb/.test(r.url())) glbReqs.push(r.url()); });
  page.on('response', (r) => { if (/director\.glb/.test(r.url())) glbReqs.push(`${r.url()} :: HTTP ${r.status()}`); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
      return orig.call(this, type, ...rest);
    };
  });
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await seedSession(page);
  await page.goto(BASE + '/movies', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  await page.goto(BASE + '/movies/demo-four-gitas/characters', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(12000);
  const s = await viewerState(page);
  OUT.bug3 = { tier: s.tier, state: s.state, glbReqs, glbFetchCount: glbReqs.length };
  await stageShot(page, `bugfix-webglblocked-${MODE}`);
  await ctx.close();
}

// --- 4. BUG-1 regression: signed-out /settings -> /signin ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  await page.goto(BASE + '/settings', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(5000);
  OUT.bug1 = { settingsUrl: page.url(), pass: page.url().endsWith('/signin') };
  await ctx.close();
}

// --- 5. Routes 200 ---
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
  const page = await ctx.newPage();
  OUT.routes = {};
  for (const path of ['/', '/movies', '/movies/demo-four-gitas', '/movies/demo-four-gitas/characters', '/movies/demo-four-gitas/story', '/movies/demo-four-gitas/storyboard', '/movies/demo-four-gitas/voices', '/movies/demo-four-gitas/library', '/movies/demo-four-gitas/production', '/movies/demo-four-gitas/write', '/movies/demo-four-gitas/review', '/movies/demo-four-gitas/gates', '/movies/films', '/new', '/settings', '/signin']) {
    try {
      const resp = await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
      OUT.routes[path] = resp.status();
    } catch (e) {
      OUT.routes[path] = `ERROR ${String(e).slice(0, 80)}`;
    }
  }
  await ctx.close();
}

OUT.pageErrors = pageErrors;
OUT.failedRequests = failedReqs;
OUT.allConsoleErrors = consoleErrors;
fs.writeFileSync(`${OUTDIR}/probe-bugfix-result-${MODE}.json`, JSON.stringify(OUT, null, 1));
console.log(JSON.stringify(OUT, null, 1));
await browser.close();
