// probe-phase5f.mjs — Gate 1 correct flow (Chromium, GPU disabled).
// New -> Mode A write -> accept-all -> gates: for each character type a
// look, SAVE it, then Lock (lock reads the saved look, not the draft).
// Then approve Gate 1 and confirm the Approved pill + production update.
// Usage: node probe-phase5f.mjs <baseUrl> <outPrefix>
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

await page.goto(`${base}/new`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
await clickText("button.choice", "Start with an idea");
await clickText("button.btn", "Next"); await sleep(800);
await setField("title", "Phase 5 Gate Test 2");
await clickText("button.btn", "Next"); await sleep(800);
await clickText("button.btn", "Create movie"); await sleep(2500);
const projectId = page.url().match(/\/movies\/([^/]+)\/write/)?.[1];
await clickText("button.btn", "Next"); await sleep(600);
await clickText("button.btn", "Next"); await sleep(600);
await clickText("button.btn", "Write the screenplay"); await sleep(3500);
await page.goto(`${base}/movies/${projectId}/review`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
for (let i = 0; i < 10; i++) { if (!(await clickText("button", "Accept"))) break; await sleep(500); }

await page.goto(`${base}/movies/${projectId}/gates`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const charKeys = await page.evaluate(() => [...document.querySelectorAll("textarea[id^='look-']")].map((t) => t.id.replace("look-", "")));
// Per character: type look -> Save -> Lock. Save/Lock buttons repeat per
// card, so scope each click to the card containing that character's textarea.
const perChar = [];
for (const k of charKeys) {
  const filled = await setField(`look-${k}`, `Test look for ${k} — tall, calm, golden robe`);
  await sleep(400);
  const saved = await page.evaluate((key) => {
    const card = document.getElementById(`look-${key}`)?.closest(".card");
    const b = [...(card?.querySelectorAll("button") ?? [])].find((n) => (n.textContent || "").trim() === "Save" && !n.disabled);
    if (!b) return false; b.click(); return true;
  }, k);
  await sleep(700);
  const locked = await page.evaluate((key) => {
    const card = document.getElementById(`look-${key}`)?.closest(".card");
    const b = [...(card?.querySelectorAll("button") ?? [])].find((n) => (n.textContent || "").trim() === "Lock this look" && !n.disabled);
    if (!b) return false; b.click(); return true;
  }, k);
  await sleep(700);
  perChar.push({ key: k, filled, saved, locked });
}
await sleep(1000);
const pills = await page.evaluate(() => [...document.querySelectorAll(".pill")].map((p) => p.textContent));
const approveEnabled = await page.evaluate(() => {
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Approve Gate 1"));
  return b ? !b.disabled : null;
});
const approved = await clickText("button", "Approve Gate 1 — character stills");
await sleep(1500);
const afterApprove = await page.evaluate(() => document.body.innerText);
save("gates1", { projectId, charKeys, perChar, pills, approveEnabled, approved, approvedShown: /Gate 1 approved/.test(afterApprove) });
// Gate 2: auto-link stills, then approve if complete.
await page.goto(`${base}/movies/${projectId}/gates?step=2`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2500);
const autoLinked = await clickText("button", "Link matching stills");
await sleep(1500);
const gate2State = await page.evaluate(() => {
  const txt = document.body.innerText;
  const linked = [...txt.matchAll(/(\d+) \/ (\d+) linked/g)].map((m) => `${m[1]}/${m[2]}`);
  const b = [...document.querySelectorAll("button")].find((n) => (n.textContent || "").includes("Approve Gate 2"));
  return { linked, approveEnabled: b ? !b.disabled : null };
});
const gate2Approved = gate2State.approveEnabled ? await clickText("button", "Approve Gate 2 — scene stills") : false;
await sleep(1500);
const gate2After = await page.evaluate(() => document.body.innerText);
save("gates2", { autoLinked, ...gate2State, gate2Approved, approvedShown: /Gate 2 approved/.test(gate2After) });
// Summary step: both gates approved, render still locked (Gate 3 pending).
await page.goto(`${base}/movies/${projectId}/gates?step=3`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
const summary = await page.evaluate(() => document.body.innerText.slice(0, 900));
save("summary", { snippet: summary });
// Production reflects Gate 1 + Gate 2.
await page.goto(`${base}/movies/${projectId}/production`, { waitUntil: "domcontentloaded", timeout: 60000 });
await sleep(2000);
save("production", { snippet: await page.evaluate(() => document.body.innerText.slice(0, 900)) });

const result = { base, projectId, sections: out.sections, pageErrors };
writeFileSync(`${outPrefix}.json`, JSON.stringify(result, null, 2));
console.log(JSON.stringify({ projectId, gates1: out.sections.gates1, gates2: out.sections.gates2, summary: out.sections.summary, pageErrors: pageErrors.length }, null, 2));
await browser.close();
