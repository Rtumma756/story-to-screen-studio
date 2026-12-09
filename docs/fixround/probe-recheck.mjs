import { chromium } from '/home/hatch/workspace/story-to-screen-studio/docs/phase5/node_modules/playwright-core/index.mjs';
const BASE = process.argv[2];
const browser = await chromium.launch({ executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
// BUG-1 with long settle
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const p = await ctx.newPage();
await p.goto(BASE + '/settings', { waitUntil: 'domcontentloaded', timeout: 60000 });
for (let i = 0; i < 6; i++) {
  await p.waitForTimeout(5000);
  const u = p.url();
  console.log(`settings t=${(i+1)*5}s url=${u}`);
  if (u.endsWith('/signin')) break;
}
console.log('BUG1 final:', p.url(), p.url().endsWith('/signin') ? 'PASS' : 'FAIL');
await ctx.close();
// landing 390px with long settle
const mob = await browser.newContext({ viewport: { width: 390, height: 844 } });
const mp = await mob.newPage();
await mp.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
for (let i = 0; i < 4; i++) {
  await mp.waitForTimeout(5000);
  const m = await mp.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, bw: document.body.scrollWidth }));
  console.log(`landing 390 t=${(i+1)*5}s`, JSON.stringify(m));
}
await browser.close();
