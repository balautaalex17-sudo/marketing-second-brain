import { test, expect, type Page } from "@playwright/test";
const pricing = "00000000-0000-4000-8000-000000000001";
const base = "/demo/fieldwork";
const diagnostics = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  diagnostics.set(page, errors);
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400 && response.url().startsWith("http://localhost:4310"))
      errors.push(`${response.status()} ${response.url()}`);
  });
});
test.afterEach(async ({ page }) => {
  expect(diagnostics.get(page)).toEqual([]);
});
async function section(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Execution record sections" })
    .getByRole("link", { name, exact: true })
    .click();
}
async function review(page: Page, type: string) {
  await page.getByRole("combobox", { name: "Review type", exact: true }).selectOption(type);
  await page.getByRole("button", { name: "Request exact-version review" }).click();
  await expect(page.getByLabel("Review reason / notes")).toBeVisible();
  await page
    .getByLabel("Review reason / notes")
    .fill("Reviewed this exact synthetic version and its limits.");
  await page.getByRole("button", { name: "Approve this version" }).click();
  await expect(page.getByLabel("Review reason / notes")).toHaveCount(0);
}
test("complete synthetic loop preserves provenance and changes the next decision", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/execution`);
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Execution", exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: "Experiments", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Check five price surfaces", exact: false }).first().click();
  await page.getByRole("button", { name: "Edit as new version" }).click();
  await page.getByLabel("Prerequisites resolved for the scope written above").check();
  await page.getByRole("combobox", { name: "Evidence state", exact: true }).selectOption("current");
  await page
    .getByRole("combobox", { name: "Measurement readiness", exact: true })
    .selectOption("fit_for_completion_check");
  await page.getByRole("button", { name: "Save new version" }).click();
  await expect(
    page.getByText("Version 2 · Local operator", { exact: false }).first(),
  ).toBeVisible();
  await section(page, "Review");
  await review(page, "study");
  await review(page, "execution");
  await section(page, "Run");
  await page.getByRole("button", { name: "Request simulated execution" }).click();
  await expect(page.getByText("Pending dispatch", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Simulate unknown outcome" }).click();
  await expect(
    page
      .locator(".ex-facts > div")
      .filter({ has: page.getByText("Action confirmation", { exact: true }) })
      .getByText("Unknown", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Request simulated execution" })).toHaveCount(0);
  await page.getByRole("button", { name: "Simulate confirmed execution" }).click();
  await page.getByRole("button", { name: "Finish work; await outcomes" }).click();
  await section(page, "Results");
  await page
    .getByLabel("Primary observed outcome", { exact: true })
    .fill("All five selected surfaces match the confirmed €80 offer in this synthetic checklist.");
  await page.getByLabel("Deviations from approved plan").fill("None in the synthetic scope.");
  await page
    .getByLabel("Measurement period", { exact: true })
    .fill("7 September 2026; one simulated verification session");
  await page.getByLabel("Actual sample / completion count").fill("Five named price surfaces");
  await page
    .getByLabel("Delayed outcomes and what remains unknown")
    .fill("Customer comprehension, conversions and retention remain unknown.");
  await page
    .getByLabel("Observed evidence / source references")
    .fill(
      "Synthetic five-surface checklist, compared with founder brief; old website source retained.",
    );
  await page
    .getByLabel("Interpretation and its limits")
    .fill(
      "This supports operational consistency only. It does not establish conversion improvement.",
    );
  await page
    .getByRole("combobox", { name: "Conclusion", exact: true })
    .selectOption("operationally_completed");
  await page.getByRole("button", { name: "Save outcome for review" }).click();
  await expect(page.getByRole("heading", { name: "Operationally completed" })).toBeVisible();
  await section(page, "Review");
  await review(page, "result");
  await section(page, "Results");
  await page
    .getByLabel("Candidate statement")
    .fill(
      "Offer consistency is an operational prerequisite; customer understanding still needs research.",
    );
  await page.getByRole("button", { name: "Create candidate learning", exact: true }).click();
  await expect(page.getByText("Candidate", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Trace this candidate in Brain" }).click();
  await expect(page.getByRole("heading", { name: "Execution learning candidates" })).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Offer consistency is an operational prerequisite; customer understanding still needs research.",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Result → action → decision → evidence" }).click();
  await expect(page).toHaveURL(new RegExp(`record=${pricing}.*section=results`));
  await page.goto(`${base}/activity?record=${pricing}`);
  await expect(
    page.getByText("Created a business-specific observation candidate.", { exact: false }),
  ).toBeVisible();
  await page.goto(base);
  await expect(page.getByRole("link", { name: "Study customer comprehension next" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "Study customer comprehension next" })).toBeVisible();
  await page.goto(`${base}/execution?record=${pricing}&section=results`);
  await page.getByRole("button", { name: "Create linked follow-up research" }).click();
  await expect(
    page.getByRole("link", { name: "Source candidate learning and reviewed result" }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(new RegExp(`record=${pricing}`));
  expect(errors).toEqual([]);
});

test("unavailable browser storage never claims a successful save", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Unavailable", "QuotaExceededError");
    };
  });
  await page.goto(`${base}/execution`);
  await page.getByRole("button", { name: "New work", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Browser storage is unavailable. Your change was not saved.",
  );
  await expect(page).not.toHaveURL(/record=/);
});
for (const width of [1440, 1067, 768, 390])
  test(`workspace navigation, density and layouts at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: 1000 });
    for (const path of [
      "/execution",
      "/execution?view=campaigns",
      "/execution?view=experiments",
      "/execution?view=reviews",
      "/execution?view=results",
      `/execution?record=${pricing}`,
      "/canary",
      "/brain?view=learnings",
    ]) {
      await page.goto(base + path);
      await expect(page.locator("#operator-main")).toBeVisible();
      if (path === "/execution") {
        await page.getByRole("textbox", { name: "Find work" }).fill("Five-customer");
        await expect(
          page.getByRole("link", { name: "Check five price surfaces", exact: false }),
        ).toHaveCount(0);
        await page.getByRole("textbox", { name: "Find work" }).fill("");
        await expect(
          page.getByRole("link", { name: "Check five price surfaces", exact: false }),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true);
      if (path === "/execution" || path === "/canary")
        await page.screenshot({
          path: `reports/execution/${width}-${path.includes("canary") ? "creative" : "queue"}.png`,
          fullPage: true,
          caret: "initial",
        });
    }
    expect(errors).toEqual([]);
  });
test("unreadable local storage is preserved and disables writes", async ({ page }) => {
  await page.goto(base);
  await page.evaluate(() =>
    localStorage.setItem("operator-desk:fieldwork:execution:v1", '{"bad":true}'),
  );
  await page.goto(`${base}/execution`);
  await expect(page.getByText("Saved execution data is invalid.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "New work" })).toBeDisabled();
  expect(
    await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:execution:v1")),
  ).toBe('{"bad":true}');
});

test("evidence and search restore keyboard focus; approved versions stay readable", async ({
  page,
}) => {
  await page.goto(`${base}/execution?record=${pricing}`);
  await page.getByRole("button", { name: "Edit as new version" }).click();
  await page.getByRole("button", { name: "Close editor" }).click();
  const source = page.locator("[data-evidence-trigger]").first();
  await source.press("Enter");
  const inspector = page.getByRole("complementary", { name: "Evidence inspector" });
  await expect(inspector).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);
  await expect(source).toBeFocused();
  const search = page.getByRole("button", { name: "Search workspace" });
  await search.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(search).toBeFocused();
  await section(page, "Review");
  await review(page, "study");
  await section(page, "Brief");
  await page.getByRole("button", { name: "Edit as new version" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Revised bounded price check");
  await page.getByRole("button", { name: "Save new version" }).click();
  await page.getByRole("combobox", { name: "Inspect version" }).selectOption("1");
  await expect(page.getByText("Initial version", { exact: false })).toBeVisible();
  await section(page, "Review");
  await expect(page.getByRole("heading", { name: "Study · version 1" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve this version" })).toHaveCount(0);
});

test("legacy drafts import without overwriting the old browser data", async ({ page }) => {
  await page.goto(base);
  const legacy = JSON.stringify([
    { id: "pricing-clarity", note: "An earlier bounded operational draft" },
  ]);
  await page.evaluate(
    (raw) => localStorage.setItem("operator-desk:fieldwork:synthetic-drafts:v1", raw),
    legacy,
  );
  await page.goto(`${base}/execution`);
  await page
    .getByRole("button", { name: "Bring earlier saved study drafts into Execution" })
    .click();
  await expect(page.getByRole("status")).toContainText("Imported 1");
  expect(
    await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:synthetic-drafts:v1")),
  ).toBe(legacy);
});
