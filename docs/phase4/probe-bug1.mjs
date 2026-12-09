// probe-bug1.mjs — BUG-1 (Phase 2 QA) re-probe: signed-out /settings
// must redirect to /signin (not render a blank AppShell), and
// signed-in /settings must still render the Settings page.
// Usage: node probe-bug1.mjs <baseUrl> <outPrefix>
// Env: variant webkit (default) or chromium.
import { chromium, webkit } from "playwright-core";
import { writeFileSync } from "node:fs";

const base = process.argv[2];
const outPrefix = process.argv[3];
const variant = process.argv[4] || "webkit";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browserType = variant === "chromium" ? chromium : webkit;

const browser = await browserType.launch({ headless: true, args: variant === "chromium" ? ["--no-sandbox"] : [] });

// Signed OUT: fresh context, no session in localStorage.
const ctxOut = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
const pageOut = await ctxOut.newPage();
const errorsOut = [];
pageOut.on("pageerror", (e) => errorsOut.push(String(e).slice(0, 300)));
await pageOut.goto(`${base}/settings`, { waitUntil: "domcontentloaded", timeout: 180000 });
await sleep(4000);
const signedOut = await pageOut.evaluate(() => ({
  url: location.pathname,
  bodyChars: document.body.innerText.length,
  h1: document.querySelector("h1")?.textContent?.trim() || null,
  hasSigninForm: !!document.querySelector('form, input[type="email"]'),
}));
await pageOut.screenshot({ timeout: 180000, path: `${outPrefix}-signedout.png` });
await ctxOut.close();

// Signed IN: demo session in localStorage.
const ctxIn = await browser.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
await ctxIn.addInitScript(() => {
  try {
    window.localStorage.setItem("s2s.session.v1", JSON.stringify({ email: "qa@studio.demo", name: "qa" }));
  } catch (e) {}
});
const pageIn = await ctxIn.newPage();
const errorsIn = [];
pageIn.on("pageerror", (e) => errorsIn.push(String(e).slice(0, 300)));
await pageIn.goto(`${base}/settings`, { waitUntil: "domcontentloaded", timeout: 180000 });
await sleep(4000);
const signedIn = await pageIn.evaluate(() => ({
  url: location.pathname,
  bodyChars: document.body.innerText.length,
  h1: document.querySelector("h1")?.textContent?.trim() || null,
  hasProviders: document.body.innerText.includes("Model providers"),
}));
await pageIn.screenshot({ timeout: 180000, path: `${outPrefix}-signedin.png` });
await ctxIn.close();
await browser.close();

const result = { variant, base, signedOut, signedIn, errorsOut, errorsIn };
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
