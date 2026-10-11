import { test, expect, type Page } from "@playwright/test";
import { demoRecords } from "../../lib/execution/demo";

const pages = [
  ["", "Overview"],
  ["brief", "Business"],
  ["brain", "Brain"],
  ["execution", "Execution"],
  ["activity", "Activity"],
  ["settings", "Settings"],
  ["reviews", "Review inbox"],
  ["diagnosis", "Diagnosis"],
  ["measurement", "Data"],
] as const;
const invented =
  /Fieldwork|Signalry|desk kit|desk-kit|€80|€72|9,280|9,600|five.customer|five price surfaces|synthetic|fictional|demo replay/i;
const diagnostics = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  diagnostics.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
});
test.afterEach(async ({ page }) => {
  expect(diagnostics.get(page)).toEqual([]);
});

for (const width of [1440, 390])
  test(`all workspace pages show only empty states at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    for (const [route, title] of pages) {
      const response = await page.goto(`/workspace${route ? `/${route}` : ""}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: title, exact: true, level: 1 })).toBeVisible();
      await expect(page.locator("body")).not.toContainText(invented);
      expect(await response!.text()).not.toMatch(invented);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true);
      expect(await page.locator('img[src*="fieldwork"], video, canvas').count()).toBe(0);
      if (["", "execution", "settings"].includes(route))
        await page.screenshot({
          path: `reports/operator-ui/empty-workspace/${route || "overview"}-${width}.png`,
          fullPage: true,
        });
    }
  });

test("old routes and scenario parameters cannot restore sample content", async ({ page }) => {
  for (const [route, title] of pages) {
    await page.goto(
      `/demo/fieldwork${route ? `/${route}` : ""}?scenario=sufficient&record=00000000-0000-4000-8000-000000000001`,
    );
    await expect(page).toHaveURL(/\/workspace(?:[/?]|$)/);
    await expect(page.getByRole("heading", { name: title, exact: true, level: 1 })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(invented);
  }
  for (const route of [
    "/",
    "/demo",
    "/execution",
    "/demo/fieldwork/canary",
    "/demo/fieldwork/experiments",
  ]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/workspace(?:[/?]|$)/);
    await expect(page.locator("body")).not.toContainText(invented);
  }
});

test("old browser records are neither displayed nor erased", async ({ page }) => {
  const stored = {
    "operator-desk:fieldwork:execution:v1": JSON.stringify(demoRecords()),
    "operator-desk:fieldwork:synthetic-drafts:v1": JSON.stringify({
      preservedUserDraft: "Owner entered note",
    }),
    "fieldwork-demo-data": JSON.stringify({ committed: true }),
  };
  await page.addInitScript((values) => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, stored);
  await page.goto("/workspace/execution?record=00000000-0000-4000-8000-000000000001");
  await expect(page.getByRole("heading", { name: "No work to show", exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("body")).not.toContainText(invented);
  for (const [key, value] of Object.entries(stored))
    expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(value);
});

test("execution views remain navigable without invented counts or actions", async ({ page }) => {
  await page.goto("/workspace/execution");
  for (const name of ["Threads", "Queue", "Campaigns", "Experiments", "Reviews", "Results"]) {
    const link = page
      .getByRole("navigation", { name: "Execution views" })
      .getByRole("link", { name, exact: true });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "No work to show", exact: true })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: /simulate|replay|produce|approve/i })).toHaveCount(
    0,
  );
});

test("missing metrics stay unavailable and account menus contain no invented business", async ({
  page,
}) => {
  await page.goto("/workspace");
  await expect(page.locator(".op-stat-empty")).toHaveText([
    "Not available",
    "Not available",
    "Not available",
    "Not available",
    "Not available",
  ]);
  await page.getByLabel("Account and business", { exact: true }).click();
  await expect(page.locator(".op-account-menu")).toContainText("No business connected");
  await expect(page.getByRole("combobox", { name: "Switch business" })).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(invented);
});

test("search and mobile navigation lead to the cleaned pages", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/workspace");
  await page.getByRole("button", { name: "Open navigation", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: "Business", exact: true })
    .click();
  await expect(page).toHaveURL(/\/workspace\/brief$/);
  await page.getByRole("button", { name: "Search workspace", exact: true }).click();
  await page.getByLabel("Search pages", { exact: true }).fill("Diagnosis");
  await page.getByRole("dialog").getByRole("link", { name: "Diagnosis", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No diagnosis available", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Search workspace", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Search workspace", exact: true })).toBeFocused();
});
