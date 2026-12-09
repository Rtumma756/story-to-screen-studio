// probe-phase5e.mjs — Gate 1/2 follow-up (Chromium, GPU disabled).
// Redoes new -> Mode A write -> accept-all, then the real Gate 1 flow:
// type a look for each mock character (their looks start empty, so Lock
// is disabled until then), lock all three, approve Gate 1; then Gate 2
// status + why it can/can't approve. Also verifies the review page's
// "Continue to Gates" renders as an enabled link once all accepted.
// Usage: node probe-phase5e.mjs <baseUrl> <outPrefix>
import { chromium } from "playwright-core";
import { writeFileSync } from "node:fs";

const base = process.argv[2];
const outPrefix = process.argv[3];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage"] });
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
await context.addInitScript(() => {
  try { window.localStorage.setItem("s2s.session.v1", JSON.stringify({ email: "qa@studio.demo", name: "qa" })); } catch (e) {}
});
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 300)));
const out = { sections: {} };
function save(s, d) { out.sections[s] = d; try { writeFileSync(`${outPrefix}.partial.json`, JSON.stringify(out, null, 2)); } catch {} }
async function clickText(selector, text) {
  return await page.evaluate((args) => {
    const [sel, txt] = args;
    const els = [...document.querySelectorAll(sel)];
    const hit = els.find((n) => (n.textContent || "").trim().includes(txt) && !n.disabled);
    if (hit) { hit.click(); return true; }
    return false;
  }, [selector, text]);
}
async function setField(id, value) {
  return await page.evaluate((args) => {
    const [elId, v] = args;
    const el = document.getElementById(elId);
    if (!el) return false;
    const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    return true;
  }, [id, value]);
}

// New -> write -> accept-all (same as 5d, condensed).
await page.goto(`${base}/new`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
await clickText("button.choice", "idea");
await clickText("button.btn", "Next"); await sleep(800);
await setField("title", "Phase 5 Gate Test");
await clickText("button.btn", "Next"); await sleep(800);
await clickText("button.btn", "Create movie"); await sleep(2500);
const projectId = page.url().match(/\/movies\/([^/]+)\/write/)?.[1];
await clickText("button.btn", "Next"); await sleep(600);
await clickText("button.btn", "Next"); await sleep(600);
await clickText("button.btn", "Write the screenplay"); await sleep(3500);
await page.goto(`${base}/movies/${projectId}/review`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
for (let i = 0; i < 10; i++) { if (!(await clickText("button", "Accept"))) break; await sleep(500); }
await sleep(1200);
const continueLink = await page.evaluate(() => {
  const a = [...document.querySelectorAll("a")].find((n) => (n.textContent || "").includes("Continue to Gates"));
  return a ? { href: a.getAttribute("href") } : null;
});
save("reviewContinue", { continueLink });

// Gates step 1: fill looks, lock, approve.
await page.goto(`${base}/movies/${projectId}/gates`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const charKeys = await page.evaluate(() => [...document.querySelectorAll("textarea[id^='look-']")].map((t) => t.id.replace("look-", "")));
const filled = [];
for (const k of charKeys) filled.push(await setField(`look-${k}`, `Test look for ${k} — tall, calm, golden robe`));
await sleep(800);
let locked = 0;
for (let i = 0; i < 10; i++) { if (!(await clickText("button", "Lock this look"))) break; locked++; await sleep(600); }
await sleep(1000);
const lockPills = await page.evaluate(() => [...document.querySelectorAll(".pill")].map((p) => p.textContent).filter((t) => /locked/i.test(t)));
const approveEnabled = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Approve Gate 1"));
  return b ? !b.disabled : null;
});
const approved = await clickText("button", "Approve Gate 1");
await sleep(1500);
const gates1Body = await page.evaluate(() => document.body.innerText);
save("gates1", { charKeys, filled, locked, lockPills, approveEnabled, approved, approvedShown: /Gate 1 approved/.test(gates1Body) });

// Gates step 2: navigate via the step link (?step=2) and read status.
await page.goto(`${base}/movies/${projectId}/gates?step=2`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const gate2 = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Approve Gate 2"));
  const msg = document.body.innerText.match(/These[^\n]*still[^\n]*|Gate 2[^\n]*/g)?.slice(0, 4) || [];
  return { approveEnabled: b ? !b.disabled : null, approvePresent: !!b, messages: msg, unlinkedMentioned: /unlinked|No still yet|not linked/i.test(document.body.innerText) };
});
save("gates2", gate2);
// Production now reflects Gate 1 approved.
await page.goto(`${base}/movies/${projectId}/production`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
const prod = await page.evaluate(() => document.body.innerText.slice(0, 1200));
save("productionAfterGate1", { snippet: prod });

const result = { base, projectId, sections: out.sections, pageErrors };
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ projectId, continueLink, gates1: out.sections.gates1, gates2: gate2, pageErrors: pageErrors.length }, null, 2));
await browser.close();
