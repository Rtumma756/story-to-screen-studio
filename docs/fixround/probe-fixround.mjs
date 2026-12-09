// Fix-round re-probe v2 (follows QA5 probeB's proven E2E flow).
// Usage: node docs/fixround/probe-fixround.mjs <base-url>
import { chromium } from '/home/hatch/workspace/story-to-screen-studio/docs/phase5/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const BASE = process.argv[2];
if (!BASE) { console.error('usage: node probe-fixround.mjs <base-url>'); process.exit(2); }
const OUT = { base: BASE };
const consoleErrors = [];
const pageErrors = [];
const failedReqs = [];

const browser = await chromium.launch({
  executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
  // Phase 4 QA pattern: Chromium rejects the VM egress proxy directly;
  // route through the localhost forward proxy on 18084.
  proxy: { server: 'http://127.0.0.1:18084' },
});
const txt = async (p) => (await p.locator('body').innerText()).replace(/\s+/g, ' ');
const lockState = async (p, key) => p.evaluate((k) => {
  const ta = document.querySelector(`#look-${k}`);
  if (!ta) return { found: false };
  const card = ta.closest('div.card');
  const btns = card ? [...card.querySelectorAll('button')].map((b) => ({ text: b.innerText.trim(), disabled: b.disabled })) : [];
  const pill = card ? card.querySelector('.pill')?.innerText : '';
  return { found: true, lookValue: ta.value, btns, pill };
}, key);

// --- B-QA5-1: favicon 200 + fresh-session console errors ---
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('requestfailed', (r) => failedReqs.push(`${r.url()} :: ${r.failure()?.errorText}`));
page.on('response', (r) => { if (r.status() >= 400) failedReqs.push(`${r.url()} :: HTTP ${r.status()}`); });
const favResp = await page.goto(BASE + '/favicon.ico', { waitUntil: 'domcontentloaded', timeout: 60000 });
OUT.favicon = { status: favResp.status(), contentType: favResp.headers()['content-type'] || '' };
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
OUT.faviconConsoleErrors = consoleErrors.filter((e) => /favicon/i.test(e));

// --- sign in + fresh project E2E (QA5 probeB flow) ---
await page.goto(BASE + '/signin', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
await page.fill('#email', 'fixround-v2@test.local');
await page.fill('#password', 'password123');
// Preview-through-proxy hydration can be slow: retry the submit until we leave /signin.
for (let attempt = 0; attempt < 4; attempt++) {
  await page.click('button[type="submit"]');
  try {
    await page.waitForURL('**/movies', { timeout: 15000 });
    break;
  } catch {
    console.log(`signin attempt ${attempt + 1}: still at ${page.url()}`);
    await page.waitForTimeout(3000);
  }
}
await page.waitForURL('**/movies', { timeout: 60000 });
await page.waitForTimeout(1200);

await page.goto(BASE + '/new', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(1500);
await page.click('button:has-text("Start with an idea")');
await page.fill('#idea', 'Fix-round probe: a lighthouse keeper argues with the sea.');
await page.click('button:has-text("Next")');
await page.waitForTimeout(800);
await page.fill('#title', 'Fix Round Probe Film');
await page.click('button:has-text("Next")');
await page.waitForTimeout(800);
await page.click('button:has-text("Create movie")');
await page.waitForURL('**/write', { timeout: 30000 });
const freshId = page.url().match(/\/movies\/([^/]+)\/write/)[1];
OUT.freshId = freshId;
await page.waitForTimeout(1200);
await page.click('button:has-text("Next")'); // write step 1 -> step 2
await page.waitForTimeout(800);
await page.fill('#idea', 'Fix-round probe: a lighthouse keeper argues with the sea.');
await page.click('button:has-text("Next")');
await page.waitForTimeout(800);
await page.click('button:has-text("Write the screenplay")');
await page.waitForURL('**/review', { timeout: 30000 });
await page.waitForTimeout(1500);
OUT.freshReviewScenes = (await txt(page)).match(/Scene \d+ —/g)?.length;
for (let i = 0; i < 7; i++) {
  const det = page.locator('details.scene').nth(i);
  const isOpen = await det.evaluate((el) => el.open);
  if (!isOpen) { await det.locator('summary').click(); await page.waitForTimeout(400); }
  const btn = det.getByRole('button', { name: 'Accept scene' });
  if (await btn.count()) { await btn.click(); await page.waitForTimeout(600); }
}
OUT.acceptedPills = await page.locator('text=Accepted').count();
await page.getByRole('link', { name: 'Continue to Gates' }).click();
await page.waitForURL('**/gates', { timeout: 30000 });
await page.waitForTimeout(1500);

// --- B-QA5-3 on GATES page (narrator) ---
const g = {};
let st = await lockState(page, 'narrator');
g.narratorInitial = st;
g.lockDisabledBeforeTyping = st.btns.find((b) => /Lock this look/.test(b.text))?.disabled ?? null;
await page.locator('#look-narrator').fill('Tall, weathered, grey beard, oilskin coat.');
await page.waitForTimeout(500);
st = await lockState(page, 'narrator');
g.lockDisabledAfterTypingUnsaved = st.btns.find((b) => /Lock this look/.test(b.text))?.disabled ?? null;
g.lockTitleWhenUnsaved = await page.evaluate(() => {
  const ta = document.querySelector('#look-narrator');
  const b = ta?.closest('div.card')?.querySelector('button:not(.secondary)');
  return b ? b.getAttribute('title') : null;
});
await page.locator('#look-narrator').locator('xpath=ancestor::div[contains(@class,"card")][1]').getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForTimeout(800);
st = await lockState(page, 'narrator');
g.lockDisabledAfterSave = st.btns.find((b) => /Lock this look/.test(b.text))?.disabled ?? null;
await page.locator('#look-narrator').locator('xpath=ancestor::div[contains(@class,"card")][1]').getByRole('button', { name: 'Lock this look' }).click();
await page.waitForTimeout(800);
st = await lockState(page, 'narrator');
g.afterLock = st;
g.errorTextAfterLock = (await txt(page)).match(/Give [^ ]+ a look first[^.]*\./)?.[0] || null;
OUT.gatesLockTest = g;

// --- B-QA5-3 on CHARACTERS page (seeker, still unlocked) ---
await page.goto(`${BASE}/movies/${freshId}/characters`, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(4000);
const c = {};
st = await lockState(page, 'seeker');
c.seekerInitial = st;
c.lockDisabledBeforeTyping = st.btns.find((b) => /Lock this look/.test(b.text))?.disabled ?? null;
await page.locator('#look-seeker').fill('Young seeker, curious eyes, travelling cloak.');
await page.waitForTimeout(500);
st = await lockState(page, 'seeker');
c.lockDisabledAfterTypingUnsaved = st.btns.find((b) => /Lock this look/.test(b.text))?.disabled ?? null;
await page.locator('#look-seeker').locator('xpath=ancestor::div[contains(@class,"card")][1]').getByRole('button', { name: 'Save changes' }).click();
await page.waitForTimeout(800);
st = await lockState(page, 'seeker');
c.lockDisabledAfterSave = st.btns.find((b) => /Lock this look/.test(b.text))?.disabled ?? null;
await page.locator('#look-seeker').locator('xpath=ancestor::div[contains(@class,"card")][1]').getByRole('button', { name: 'Lock this look' }).click();
await page.waitForTimeout(800);
c.afterLock = await lockState(page, 'seeker');
OUT.charactersLockTest = c;

// --- BUG-1 regression: signed-out /settings -> /signin (fresh context, done last) ---
const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
const p2 = await ctx2.newPage();
await p2.goto(BASE + '/settings', { waitUntil: 'domcontentloaded', timeout: 60000 });
await p2.waitForTimeout(5000);
OUT.bug1 = { settingsUrl: p2.url(), pass: p2.url().endsWith('/signin') };
await ctx2.close();

// --- 390px overflow ---
const mob = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
const mp = await mob.newPage();
const overflow = {};
for (const path of ['/', '/movies', '/movies/demo-four-gitas', '/movies/demo-four-gitas/story', '/movies/demo-four-gitas/characters', '/movies/demo-four-gitas/gates', '/signin', '/settings', '/new']) {
  await mp.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await mp.waitForTimeout(2500);
  const m = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  overflow[path] = m.sw === m.iw ? 'ok' : `OVERFLOW sw=${m.sw} iw=${m.iw}`;
}
OUT.overflow390 = overflow;

OUT.pageErrors = pageErrors;
OUT.failedRequests = failedReqs;
OUT.allConsoleErrors = consoleErrors;
fs.writeFileSync('/home/hatch/workspace/story-to-screen-studio/docs/fixround/probe-result.json', JSON.stringify(OUT, null, 1));
console.log(JSON.stringify(OUT, null, 1));
await browser.close();
