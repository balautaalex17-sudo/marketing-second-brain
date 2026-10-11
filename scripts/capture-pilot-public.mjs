// Explicitly public, read-only inspection in a fresh browser. No stored sessions or inference actions.
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
const output = path.resolve("reports/creative-pilot/public-captures");
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const records = [];
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  for (const [name, url] of [
    ["landing", "https://nexaswork.com"],
    ["writing-entry", "https://nexaswork.com/dashboard/writing"],
  ]) {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(output, `${name}.png`) });
    records.push({
      name,
      requestedUrl: url,
      finalUrl: page.url(),
      status: response?.status(),
      capturedAt: new Date().toISOString(),
      text: (await page.locator("body").innerText()).slice(0, 7000),
      evidenceLimit: "Public unauthenticated page only; no completed feedback or payment observed.",
    });
  }
  await fs.writeFile(path.join(output, "provenance.json"), JSON.stringify(records, null, 2));
  console.log(JSON.stringify(records));
} finally {
  await browser.close();
}
