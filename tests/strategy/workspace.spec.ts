import { test, expect, type Page } from "@playwright/test";
const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const values: string[] = [];
  errors.set(page, values);
  page.on("pageerror", (e) => values.push(e.message));
});
test.afterEach(async ({ page }) => {
  expect(errors.get(page)).toEqual([]);
});
async function open(page: Page, tab = "focus", selected = "") {
  await page.goto(`/preview/strategy?tab=${tab}${selected ? `&selected=${selected}` : ""}`);
  await expect(
    page.getByRole("heading", { name: "Strategy & priorities", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Loading saved sample…")).toHaveCount(0);
}
test("preview Overview stays in the sample workspace and links to Strategy", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await expect(page).toHaveURL(/\/preview\/overview$/);
  await expect(page.getByRole("heading", { name: "Overview", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Overview", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(page.getByRole("note")).toContainText("not connected to live business data");
  await page.getByRole("link", { name: "Open Strategy & priorities →" }).click();
  await expect(page).toHaveURL(/\/preview\/strategy$/);
  await expect(
    page.getByRole("heading", { name: "Strategy & priorities", exact: true }),
  ).toBeVisible();
});
async function save(page: Page, dialog: string) {
  await page
    .getByRole("dialog", { name: dialog, exact: true })
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(page.getByRole("dialog", { name: dialog, exact: true })).toHaveCount(0);
}
async function decide(
  page: Page,
  name: string,
  rationale = "Reviewed against available sample evidence",
) {
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByLabel("Decision rationale").fill(rationale);
  await save(page, "Record a decision");
}
for (const width of [1536, 390])
  test(`all tabs render at ${width}px with accessible selected states`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1024 });
    for (const tab of ["focus", "direction", "bottlenecks", "priorities", "roadmap"]) {
      await open(page, tab);
      await expect(page.locator(".sp-inspector")).toHaveCount(0);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
      ).toBe(true);
      await page.screenshot({
        path: `.impeccable/review/strategy-${tab}-${width}.png`,
        fullPage: true,
      });
    }
    await open(page, "priorities", "priority:p1");
    await expect(
      page.getByRole("dialog", { name: "Validate activation tracking details" }),
    ).toBeVisible();
    await page.screenshot({
      path: `.impeccable/review/strategy-inspector-${width}.png`,
      fullPage: false,
    });
    await page.keyboard.press("Escape");
    await expect(page.locator(".sp-inspector")).toHaveCount(0);
  });
test("Direction drafts are reviewed, versioned, persistent and reflected in Focus", async ({
  page,
}) => {
  await open(page, "direction", "choice:goal");
  await page.getByRole("button", { name: "Edit choice", exact: true }).click();
  await page.getByLabel("Outcome", { exact: false }).fill("Improve first-session learning");
  await page
    .getByLabel("Why this choice?", { exact: false })
    .fill("Use completion and feedback to review first-session value.");
  await page.getByRole("button", { name: "Save draft revision", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Draft strategy revision", exact: true }),
  ).toHaveCount(0);
  await expect(page.locator(".sp-choice-title").first()).toHaveText("Improve first-use success");
  await page.getByRole("button", { name: "Review proposed changes" }).click();
  await expect(page.getByRole("dialog", { name: "Review strategy revision" })).toContainText(
    "2 approved commitments will need review",
  );
  await page.getByRole("button", { name: "Apply reviewed revision" }).click();
  await expect(
    page.getByRole("dialog", { name: "Review strategy revision", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("navigation", { name: "Strategy tabs", exact: true })
    .getByRole("link", { name: "Focus", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Improve first-session learning", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Improve first-session learning", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Review validate activation tracking", { exact: true }),
  ).toBeVisible();
});
test("approval is idempotent and updates shared filter counts without starting work", async ({
  page,
}) => {
  await open(page, "priorities", "priority:p3");
  await decide(page, "Approve");
  await decide(page, "Review approval");
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(
    page
      .getByRole("group", { name: "Decision state" })
      .getByRole("button", { name: "Approved 3", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Strategy tabs", exact: true })
    .getByRole("link", { name: "Roadmap", exact: true })
    .click();
  const next = page.locator(".sp-roadmap > section").nth(1);
  await expect(
    next.getByRole("button", { name: "Improve onboarding guidance", exact: true }),
  ).toHaveCount(1);
  await expect(next).toContainText("Waiting on");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem("operator-strategy-preview-v1")!,
        ).state.cycles[0].priorities.find((p: { id: string }) => p.id === "p3").commitment,
    ),
  ).toMatchObject({ horizon: "Next", implementation: "Not started", executionId: "" });
  await page.reload();
  await expect(
    next.getByRole("button", { name: "Improve onboarding guidance", exact: true }),
  ).toHaveCount(1);
});
test("Bottlenecks exposes original evidence and links one research draft", async ({ page }) => {
  await open(page, "bottlenecks");
  await page.getByRole("button", { name: /Setup friction.*Hypothesis/ }).click();
  const inspector = page.getByRole("dialog", { name: "Setup friction details" });
  await expect(inspector.getByRole("link").first()).toHaveAttribute(
    "href",
    /preview\/intelligence.*selected=/,
  );
  await inspector.getByRole("button", { name: "Create investigation" }).click();
  await page
    .getByLabel("Investigation question")
    .fill("Compare first-session completion by device");
  await save(page, "Request evidence");
  await expect(inspector.getByRole("link", { name: "Open investigation" })).toBeVisible();
  await page.reload();
  await expect(inspector.getByRole("link", { name: "Open investigation" })).toBeVisible();
  await inspector.getByRole("link", { name: "Open investigation" }).click();
  await expect(
    page.getByRole("dialog", { name: "Compare first-session completion by device details" }),
  ).toContainText("Compare first-session completion by device");
  await expect(page.getByRole("link", { name: /^Originating bottleneck:/ })).toHaveAttribute(
    "href",
    /tab=bottlenecks/,
  );
  await page.getByRole("link", { name: "Open linked research work" }).click();
  await expect(page.getByRole("dialog", { name: "Linked sample work details" })).toContainText(
    "Compare first-session completion by device",
  );
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("operator-strategy-preview-v1")!).execution.length,
    ),
  ).toBe(1);
});
test("deferral requires a reason and condition and stays out of the roadmap", async ({ page }) => {
  await open(page, "priorities", "priority:p6");
  await page.getByRole("button", { name: "Defer", exact: true }).click();
  await page.getByLabel("Decision rationale").fill("Finish measurement first");
  await page
    .getByLabel("Review date or reconsideration condition")
    .fill("After the event audit is reviewed");
  await save(page, "Record a decision");
  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Investigate mobile activation details" }),
  ).toContainText("After the event audit is reviewed");
  await page
    .getByRole("navigation", { name: "Strategy tabs", exact: true })
    .getByRole("link", { name: "Roadmap", exact: true })
    .click();
  await expect(page.locator(".sp-roadmap")).not.toContainText("Investigate mobile activation");
});
test("dependency resolution changes readiness, and outcome review remains explicit", async ({
  page,
}) => {
  await open(page, "roadmap", "initiative:p1");
  await page.getByRole("button", { name: "Record implementation completed" }).click();
  await page
    .getByLabel("Evidence or completion notes")
    .fill("Verified all named event types against the sample records");
  await save(page, "Record implementation completed");
  await expect(
    page.getByRole("dialog", { name: "Validate activation tracking details" }),
  ).toContainText("Outcome review pending");
  await page.getByRole("button", { name: "Review outcome", exact: true }).click();
  await page
    .getByLabel("Finding, uncertainty & next decision")
    .fill("Measurement is usable. No causal improvement established; test setup next.");
  await page.locator('input[name="references"][value="activation-measurement"]').check();
  await save(page, "Review the business outcome");
  await expect(
    page.getByRole("dialog", { name: "Validate activation tracking details" }),
  ).toContainText("Outcome reviewed");
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await page
    .locator(".sp-roadmap")
    .getByRole("button", { name: "Simplify first-use setup", exact: true })
    .click();
  await page.getByRole("button", { name: "Move to Now", exact: true }).click();
  await page.getByLabel("Reason for this change").fill("Tracking dependency completed");
  await save(page, "Change planning horizon");
  await expect(
    page.getByRole("dialog", { name: "Simplify first-use setup details" }),
  ).toContainText("Not started");
  await page.reload();
  await expect(
    page.getByRole("dialog", { name: "Simplify first-use setup details" }),
  ).toContainText("Strategy v1 · Now");
});
test("filters, comparison, back/forward, deep links and keyboard focus work", async ({ page }) => {
  await open(page, "priorities");
  await page.getByLabel("Search priorities").fill("activation");
  await page.getByLabel("Compare Validate activation tracking").check();
  await page.getByLabel("Compare Investigate mobile activation").check();
  await page.getByRole("button", { name: "Compare (2/3)" }).click();
  await expect(page.getByRole("dialog", { name: "Compare priorities" })).toContainText(
    "Expected impact · estimate",
  );
  await page.getByRole("button", { name: "Close Compare priorities" }).click();
  const row = page.getByRole("button", {
    name: /Validate activation tracking.*Make activation measurable/,
  });
  await row.click();
  await expect(page).toHaveURL(/selected=priority%3Ap1/);
  await page.goBack();
  await expect(page.locator(".sp-inspector")).toHaveCount(0);
  await page.goForward();
  await expect(page.locator(".sp-inspector")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
  await page
    .getByRole("navigation", { name: "Strategy tabs", exact: true })
    .getByRole("link", { name: "Direction", exact: true })
    .click();
  await page
    .getByRole("navigation", { name: "Strategy tabs", exact: true })
    .getByRole("link", { name: "Priorities", exact: true })
    .click();
  await expect(page.getByLabel("Search priorities")).toHaveValue("activation");
});
test("empty planning starts in Direction without fabricated facts", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "operator-strategy-preview-v1",
      JSON.stringify({
        state: {
          schemaVersion: 1,
          tenantId: "sample",
          businessId: "sample",
          revision: 0,
          cycles: [],
        },
        execution: [],
      }),
    ),
  );
  await open(page);
  await page.getByRole("button", { name: "Create planning cycle", exact: true }).click();
  await page.getByLabel("Cycle name").fill("New cycle");
  await save(page, "Create planning cycle");
  await expect(page).toHaveURL(/tab=direction/);
  await expect(page.locator(".sp-direction")).toContainText("No approved choice");
  await expect(page.locator(".sp-main")).not.toContainText("44%");
});
