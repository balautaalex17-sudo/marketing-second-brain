import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";

const origin = process.env.OPERATOR_BASE_URL ?? "http://localhost:3100";
if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
  throw new Error("Local verification only");
const base = origin + "/demo/fieldwork";
const out = "reports/operator-ui/screenshots";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [],
  checks = [];
let failure = null;
const routes = [
  ["", "Overview"],
  ["/brief", "Business brief"],
  ["/reviews", "Review inbox"],
  ["/measurement", "Data"],
  ["/experiments", "Experiments"],
  ["/diagnosis", "Diagnosis"],
  ["/activity", "Activity"],
  ["/settings", "Settings"],
  ["/canary", "Campaign package review"],
];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (error) => errors.push(error.message));
  async function visit(route, title) {
    const response = await page.goto(base + route);
    expect(response.status()).toBe(200);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
  }
  async function capture(name) {
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      "Page must fit viewport: " + name,
    ).toBe(true);
    await page.screenshot({
      path: out + "/direct-" + name + ".png",
      fullPage: true,
      caret: "initial",
    });
  }
  for (const width of [1440, 768, 390]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const [route, title] of routes) {
      await visit(route, title);
      await capture((route.slice(1) || "overview") + "-" + width);
      checks.push({ route: route || "/", width, status: 200, overflow: false });
    }
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await visit("?scenario=empty", "Overview");
  await expect(page.getByText("No pending reviews returned")).toBeVisible();
  await expect(
    page.getByText("The older website price and the confirmed offer disagree.", { exact: false }),
  ).toHaveCount(0);
  await visit("?scenario=stale", "Overview");
  await expect(page.getByText("Snapshot stale.", { exact: false })).toBeVisible();
  checks.push({ behavior: "Empty and stale overview states", passed: true });
  await visit("", "Overview");
  await page.getByRole("link", { name: "View source" }).first().click();
  const inspector = page.getByRole("complementary", { name: "Evidence inspector" });
  await expect(inspector).toContainText("€9,280");
  await expect(inspector).toBeFocused({ timeout: 15000 });
  await capture("evidence-1440");
  await page.keyboard.press("Escape");
  await expect(inspector).toBeHidden();
  expect(
    await page.evaluate(() => document.activeElement?.hasAttribute("data-evidence-trigger")),
  ).toBe(true);
  await page.locator(".op-review-row summary").first().click();
  await expect(
    page.locator(".op-review-row").first().getByRole("link", { name: "Open review" }),
  ).toBeVisible();
  checks.push({
    behavior: "Evidence panel, Escape, focus return, expandable review",
    passed: true,
  });
  await page.getByRole("button", { name: "Search workspace" }).click();
  await page.getByRole("textbox", { name: "Search pages" }).fill("Experiments");
  await page.getByRole("dialog").getByRole("link", { name: "Experiments", exact: true }).click();
  await page.waitForURL("**/experiments");
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  checks.push({ behavior: "Workspace search, navigation, keyboard shortcut", passed: true });
  await visit("/activity", "Activity");
  await page.getByRole("link", { name: /^Failures/ }).click();
  await page.waitForURL("**/activity?filter=failures");
  await expect(
    page.getByRole("link", { name: "Website ingestion failed", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "August orders reconciled", exact: true }),
  ).toHaveCount(0);
  checks.push({ behavior: "Activity filter", passed: true });
  await visit("/measurement", "Data");
  await page.getByRole("button", { name: "Preview and map rows" }).click();
  await expect(page.getByRole("table", { name: "Synthetic Fieldwork row review" })).toBeVisible();
  await page.getByRole("button", { name: "Commit 1 accepted rows", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Synthetic commit complete");
  await page.reload();
  await page.getByRole("button", { name: "Preview and map rows" }).click();
  await expect(page.getByRole("status")).toContainText("Synthetic commit complete");
  await visit("/measurement?scenario=failed", "Data");
  await expect(
    page.getByRole("button", { name: "Commit 1 accepted rows", exact: true }),
  ).toHaveCount(0);
  checks.push({
    behavior: "Sample review, commit persistence, failed import cannot commit",
    passed: true,
  });
  await visit("/experiments", "Experiments");
  await page
    .getByRole("combobox", { name: "Study", exact: true })
    .selectOption("customer-interviews");
  const hypothesis = page.getByRole("textbox", { name: "Reviewed hypothesis" });
  await expect(hypothesis).toHaveValue(/five target customers/);
  await hypothesis.fill("A material change");
  await expect(
    page.getByRole("button", { name: "Save synthetic draft", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Restore reviewed hypothesis" }).click();
  await page.getByRole("button", { name: "Save synthetic draft", exact: true }).click();
  await expect(
    page.getByRole("list", { name: "Synthetic local drafts" }).getByRole("listitem"),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Save synthetic draft", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Duplicate drafts are prevented");
  await page.reload();
  await expect(
    page.getByRole("list", { name: "Synthetic local drafts" }).getByRole("listitem"),
  ).toHaveCount(1);
  await capture("experiments-saved-1440");
  checks.push({
    behavior:
      "Study selection, material edit invalidation, restore, save, duplicate prevention, persistence",
    passed: true,
  });
  await visit("/diagnosis?scenario=available", "Diagnosis");
  await expect(page.getByRole("link", { name: "Compare studies" })).toBeVisible();
  await visit("/canary", "Campaign package review");
  await page.getByRole("button", { name: "Request simulated stop", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Pending dispatch");
  await expect(page.getByRole("status")).not.toContainText("Confirmed paused");
  checks.push({ behavior: "Available diagnosis and simulated stop remains pending", passed: true });
  await page.setViewportSize({ width: 390, height: 1000 });
  await visit("", "Overview");
  await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden();
  await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Settings", exact: true })
    .click();
  await page.waitForURL("**/settings");
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visit("", "Overview");
  expect(
    await page
      .locator(".op-button")
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe("0s");
  checks.push({
    behavior: "Mobile navigation, Escape, link closes menu, reduced motion",
    passed: true,
  });
} catch (error) {
  failure = error.message;
  process.exitCode = 1;
} finally {
  await browser.close();
  await writeFile(
    "reports/operator-ui/direct-reference-verification.json",
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        origin,
        passed: failure === null && errors.length === 0,
        failure,
        checks,
        errors,
      },
      null,
      2,
    ),
  );
}
if (errors.length) process.exitCode = 1;
console.log(JSON.stringify({ checks: checks.length, errors, failure }));
