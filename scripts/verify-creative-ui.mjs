import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";

// This check uses only fresh local demo contexts, never authenticated business data.
const base = "http://127.0.0.1:4310/demo/fieldwork";
const output = path.resolve("reports/creative-pilot/ui");
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const checks = [];
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const page = await context.newPage(),
      errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${base}/execution?view=queue`);
    await page
      .getByRole("link", { name: "Compare two offer messages", exact: false })
      .first()
      .click();
    const sections = page.getByRole("navigation", { name: "Execution record sections" });
    await sections.getByRole("link", { name: "Assets / variants", exact: true }).click();
    const tools = page.getByRole("combobox", { name: "Creative tool", exact: true });
    await expect(tools.first()).toBeVisible();
    await expect(tools.first().locator("option")).toHaveText([
      "SVG annotation / layout",
      "OpenAI illustration",
      "Remotion video",
    ]);
    for (const control of await tools.all()) await expect(control).toBeDisabled();
    for (const control of await page
      .getByRole("button", { name: "Produce saved private creative", exact: true })
      .all())
      await expect(control).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await page.screenshot({ path: path.join(output, `creative-${width}.png`), fullPage: true });
    await sections.getByRole("link", { name: "Results", exact: true }).click();
    await page.getByText("Import outcomes and economic evidence", { exact: true }).click();
    await expect(page.getByLabel("Observation export", { exact: true })).toBeDisabled();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
    await page.screenshot({ path: path.join(output, `outcomes-${width}.png`), fullPage: true });
    expect(errors).toEqual([]);
    checks.push({
      width,
      status: "PASS",
      providerActionsDisabled: true,
      horizontalOverflow: false,
      pageErrors: errors,
    });
    await context.close();
  }
  await fs.writeFile(
    path.join(output, "verification.json"),
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        checks,
        scope:
          "Local production build, isolated synthetic demo contexts. Hosted Auth and real business production are not covered.",
      },
      null,
      2,
    ) + "\n",
  );
  console.log(JSON.stringify(checks));
} finally {
  await browser.close();
}
