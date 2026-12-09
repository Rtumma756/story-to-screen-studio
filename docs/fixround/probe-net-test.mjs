import { chromium } from '/home/hatch/workspace/story-to-screen-studio/docs/phase5/node_modules/playwright-core/index.mjs';
const browser = await chromium.launch({ executablePath: '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome', args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'], proxy: { server: 'http://127.0.0.1:18084' } });
const page = await (await browser.newContext()).newPage();
const t0 = Date.now();
try {
  const r = await page.goto('https://story-to-screen-studio-13hkvbudx-rtumma756.vercel.app/', { waitUntil: 'domcontentloaded', timeout: 90000 });
  console.log('landing via browser proxy:', r.status(), `${Date.now()-t0}ms`, (await page.title()));
} catch (e) { console.log('landing FAIL:', String(e).split('\n')[0]); }
await browser.close();
