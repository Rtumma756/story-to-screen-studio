// probe-phase5d.mjs — Phase 5 workflow sweep (Chromium, GPU disabled).
// Full end-to-end on a FRESH project in a throwaway browser profile
// (localStorage only — no hosted DB, no repo data touched):
//   1. /new wizard: Mode A -> title -> create -> lands on /write.
//   2. Write: Mode A mock generation -> screenplay with 7 scenes.
//   3. Review: accept every scene -> "Continue to Gates" enables.
//   4. Gates: Gate 1 — lock every character look -> approve Gate 1;
//      Gate 2 — report status + why it can/can't approve.
//   5. Voices: Gate 3 buttons disabled with the real reason; narration
//      audio plays locally (relative /demo/... URLs) + volume slider
//      changes real volume.
//   6. Production: warnings render; Render button stays disabled.
//   7. Final Films: honestly-empty copy present.
//   8. Desktop (1280px) overflow across all workspaces.
// Usage: node probe-phase5d.mjs <baseUrl> <outPrefix> [variant]
//   variant: chromium-desktop (default) | chromium-iphone
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const base = process.argv[2];
const outPrefix = process.argv[3];
const variant = process.argv[4] || "chromium-desktop";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isIphone = variant.includes("iphone");
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"],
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
const consoleErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text().slice(0, 300)); });
const partial = { variant, base, sections: {} };
function save(section, data) { partial.sections[section] = data; try { writeFileSync(`${outPrefix}.partial.json`, JSON.stringify(partial, null, 2)); } catch {} }
async function clickText(selector, text) {
  return await page.evaluate((args) => {
    const [sel, txt] = args;
    const els = [...document.querySelectorAll(sel)];
    const hit = els.find((n) => (n.textContent || "").trim().includes(txt) && !n.disabled);
    if (hit) { hit.click(); return true; }
    return false;
  }, [selector, text]);
}
const bodyText = async () => await page.evaluate(() => document.body.innerText.slice(0, 6000));

// --- 1. New movie wizard --------------------------------------------------
await page.goto(`${base}/new`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const pickedA = await clickText("button.choice", "idea");
await clickText("button.btn", "Next");
await sleep(1000);
await page.evaluate(() => {
  const t = document.querySelector("#title");
  if (t) { const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set; setter.call(t, "Phase 5 Test Film"); t.dispatchEvent(new Event("input", { bubbles: true })); }
});
await clickText("button.btn", "Next");
await sleep(1000);
const created = await clickText("button.btn", "Create movie");
await sleep(2500);
const afterCreateUrl = page.url();
const projectId = afterCreateUrl.match(/\/movies\/([^/]+)\/write/)?.[1] || null;
save("new", { pickedA, created, afterCreateUrl, projectId });

// --- 2. Write: Mode A ------------------------------------------------------
await sleep(1500);
const writeStep1 = (await bodyText()).includes("Step 1 of 3");
await clickText("button.btn", "Next"); await sleep(800);
await clickText("button.btn", "Next"); await sleep(800);
const wrote = await clickText("button.btn", "Write the screenplay");
await sleep(4000);
const writeBody = await bodyText();
const screenplayWritten = /7 scenes|Scene 1/.test(writeBody);
save("write", { writeStep1, wrote, screenplayWritten, url: page.url() });

// --- 3. Review: accept all -------------------------------------------------
await page.goto(`${base}/movies/${projectId}/review`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
let accepted = 0;
for (let i = 0; i < 10; i++) {
  const ok = await clickText("button", "Accept");
  if (!ok) break;
  accepted++;
  await sleep(600);
}
await sleep(1500);
const reviewBody = await bodyText();
const continueEnabled = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Continue to Gates"));
  return b ? !b.disabled : null;
});
const reviewSummary = { accepted, allAccepted: /Ready for gates/.test(reviewBody), continueEnabled };
save("review", reviewSummary);

// --- 4. Gates ---------------------------------------------------------------
await page.goto(`${base}/movies/${projectId}/gates`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const gate1Before = await page.evaluate(() => document.body.innerText.match(/Gate 1[^\n]*/)?.[0] || null);
// Lock every unlocked character look.
let locked = 0;
for (let i = 0; i < 10; i++) {
  const ok = await clickText("button", "Lock this look");
  if (!ok) break;
  locked++;
  await sleep(600);
}
await sleep(1000);
const gate1ApproveEnabled = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Approve Gate 1"));
  return b ? !b.disabled : null;
});
const gate1Approved = await clickText("button", "Approve Gate 1");
await sleep(1500);
const gatesBody = await bodyText();
save("gates1", { gate1Before, locked, gate1ApproveEnabled, gate1Approved, approvedShown: /Gate 1 approved|Approved/.test(gatesBody) });
// Gate 2 (step 2).
await clickText("button", "Scene stills").catch(() => {});
await page.evaluate(() => {
  const a = [...document.querySelectorAll("a")].find((n) => (n.textContent || "").includes("Scene stills"));
  if (a) a.click();
});
await sleep(1500);
const gate2Body = await bodyText();
const gate2ApproveEnabled = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Approve Gate 2"));
  return b ? !b.disabled : null;
});
save("gates2", { gate2ApproveEnabled, snippet: gate2Body.slice(0, 900) });

// --- 5. Voices: Gate 3 disabled + audio playback + volume ------------------
await page.goto(`${base}/movies/${projectId}/voices`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(3000);
const gate3 = await page.evaluate(() => {
  const btns = [...document.querySelectorAll("button")].filter((b) => (b.textContent || "").includes("Choose"));
  return btns.map((b) => ({ disabled: b.disabled, title: b.title || null }));
});
const audio = await page.evaluate(async () => {
  const a = document.querySelector("audio");
  if (!a) return { present: false };
  const src = a.currentSrc || a.src;
  try {
    a.volume = 0.5;
    await a.play();
    await new Promise((r) => setTimeout(r, 2000));
    const t = a.currentTime;
    a.pause();
    return { present: true, src: src.slice(-60), playedTo: t, volume: a.volume, paused: a.paused };
  } catch (e) {
    return { present: true, src: src.slice(-60), error: String(e).slice(0, 200) };
  }
});
const volumeSlider = await page.evaluate(() => {
  const s = document.querySelector('input[type="range"]');
  if (!s) return null;
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
  setter.call(s, "30");
  s.dispatchEvent(new Event("input", { bubbles: true }));
  s.dispatchEvent(new Event("change", { bubbles: true }));
  return { moved: true };
});
await sleep(500);
const audioVolumeAfter = await page.evaluate(() => {
  const a = document.querySelector("audio");
  return a ? a.volume : null;
});
save("voices", { gate3, audio, volumeSlider, audioVolumeAfter });

// --- 6. Production -----------------------------------------------------------
await page.goto(`${base}/movies/${projectId}/production`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const prodBody = await bodyText();
const renderDisabled = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => /render/i.test(n.textContent || ""));
  return b ? { disabled: b.disabled, text: (b.textContent || "").trim().slice(0, 80) } : null;
});
save("production", { renderDisabled, snippet: prodBody.slice(0, 700) });

// --- 7. Final Films -----------------------------------------------------------
await page.goto(`${base}/movies/films`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const filmsBody = await bodyText();
save("films", { honestlyEmpty: /not a finished film|No.*rendered|no film/i.test(filmsBody), snippet: filmsBody.slice(0, 500) });

// --- 8. Desktop overflow -------------------------------------------------------
const overflow = {};
const pages = ["", "/story", "/storyboard", "/characters", "/library", "/voices", "/production", "/write", "/review", "/gates"];
for (const w of pages) {
  await page.goto(`${base}/movies/${projectId}${w}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await sleep(2000);
  overflow[w || "/"] = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    overflowX: document.documentElement.scrollWidth > window.innerWidth,
  }));
}
save("overflowDesktop", overflow);

const result = { variant, base, sections: partial.sections, pageErrors, consoleErrors };
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ variant, new: partial.sections.new, write: partial.sections.write, review: reviewSummary, gates1: partial.sections.gates1, gates2Enabled: gate2ApproveEnabled, voices: { gate3, audio, audioVolumeAfter }, production: { renderDisabled }, films: partial.sections.films, overflowXAny: Object.values(overflow).some((o) => o.overflowX), pageErrors: pageErrors.length, consoleErrors: consoleErrors.length }, null, 2));
await browser.close();
