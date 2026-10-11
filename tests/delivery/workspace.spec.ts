import { test, expect, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { deliverySample } from "../../lib/delivery/sample";
import { applyCommand, planReviews } from "../../lib/execution/workflow";
import { currentVersion } from "../../lib/execution/contracts";
import { pageTitles, type DeliveryPage } from "../../lib/delivery/contracts";
const key = "operator-strategy-preview-v1";
test("safe test launch separates a pending request from confirmed delivery", async ({ page }) => {
  const fixture = deliverySample();
  const actor = { ...fixture.actor, mode: "demo" as const };
  const plan = structuredClone(
    currentVersion(fixture.execution.find((r) => r.workType === "campaign" && r.attempts.length)!)
      .plan,
  );
  plan.title = "Isolated launch verification";
  const id = "d0000000-0000-4000-8000-000000009999";
  let record = applyCommand(
    null,
    { type: "create", workType: "campaign", plan },
    actor,
    id,
    "create-test",
    "2026-09-29T10:00:00Z",
  );
  for (const reviewType of [...planReviews(record), "execution" as const]) {
    record = applyCommand(
      record,
      { type: "request_review", reviewType },
      actor,
      id,
      `request-${reviewType}`,
      "2026-09-29T10:00:00Z",
    );
    record = applyCommand(
      record,
      {
        type: "review",
        reviewType,
        decision: "approved",
        notes: "Disposable fixture checks",
        conditions: "",
      },
      actor,
      id,
      `approve-${reviewType}`,
      "2026-09-29T10:00:00Z",
    );
  }
  fixture.execution.push(record);
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    },
    { key, value: { state: fixture.state, execution: fixture.execution } },
  );
  await open(page, "campaigns");
  await page.getByRole("button", { name: /Isolated launch verification/ }).click();
  await page.getByRole("button", { name: "Review launch" }).click();
  const preview = page.getByRole("dialog", { name: "Review execution request" });
  await expect(preview).toContainText("isolated test integration");
  await preview.getByRole("button", { name: "Confirm request" }).click();
  await expect(preview).not.toBeVisible();
  let stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
  expect(stored.execution.find((r: { id: string }) => r.id === id).state).not.toBe("running");
  await expect(page.locator(".dl-inspector")).toContainText("Start requested");
  await page.getByRole("button", { name: "Test integration receipt" }).click();
  const receipt = page.getByRole("dialog", { name: "Isolated test integration receipt" });
  await receipt.getByLabel("Test receipt").selectOption("confirmed");
  await receipt.getByLabel("Receipt note").fill("Test provider receipt; no external request");
  await receipt.getByRole("button", { name: "Record", exact: true }).click();
  await expect(receipt).not.toBeVisible();
  stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
  expect(stored.execution.find((r: { id: string }) => r.id === id).state).toBe("running");
  await open(page, "live");
  await expect(page.getByRole("button", { name: /Isolated launch verification/ })).toBeVisible();
});
async function open(page: Page, tab = "work") {
  await page.goto(`/preview/delivery?tab=${tab}`);
  await expect(
    page.getByRole("heading", { name: pageTitles[tab as DeliveryPage], exact: true }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate((k) => localStorage.getItem(k) !== null, key)).toBe(true);
}

test("all eight pages, closed inspectors, scoped filters and history", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const tab of [
    "work",
    "experiments",
    "campaigns",
    "creative",
    "live",
    "review",
    "learnings",
    "decisions",
  ]) {
    await open(page, tab);
    await expect(page.locator(".dl-inspector")).toHaveCount(0);
    await expect(page.locator(".dl-main")).toBeVisible();
  }
  await open(page);
  const search = page.getByRole("searchbox", { name: "Search production", exact: true });
  await search.fill("Exam preparation");
  await page.getByRole("button", { name: /Exam preparation page brief/ }).click();
  await expect(page.getByRole("dialog", { name: "Exam preparation page brief" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".dl-inspector")).toHaveCount(0);
  await expect(search).toHaveValue("Exam preparation");
  await expect(page.getByRole("button", { name: /Exam preparation page brief/ })).toBeFocused();
  await page.goBack();
  await expect(page.getByRole("dialog", { name: "Exam preparation page brief" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("dialog", { name: "Exam preparation page brief" })).toBeVisible();
  await expect(search).toHaveValue("Exam preparation");
  expect(errors).toEqual([]);
});
test("roadmap commitment creates linked work, a brief and campaign draft", async ({ page }) => {
  await open(page);
  await page.goto("/preview/strategy?tab=roadmap&selected=initiative:p2");
  await page.getByRole("button", { name: "Prepare in Execution" }).click();
  await expect(page.getByRole("link", { name: /Open in Execution/ })).toBeVisible();
  await page.getByRole("link", { name: /Open in Execution/ }).click();
  await expect(page.locator(".dl-inspector")).toBeVisible();
  await page.getByRole("button", { name: "Edit brief & configuration" }).click();
  const dialog = page.getByRole("dialog", { name: "Edit brief & configuration" });
  await dialog.getByLabel("Deliverables").fill("Review the onboarding landing copy");
  await dialog.getByLabel("Acceptance criteria").fill("Approved copy and working destination");
  await dialog.getByLabel("Owner", { exact: true }).fill("QA owner");
  await dialog.getByRole("button", { name: "Save new draft version" }).click();
  await expect(dialog).not.toBeVisible();
  await page.getByRole("button", { name: "Prepare campaign" }).click();
  const create = page.getByRole("dialog", { name: "Create draft" });
  await create.getByLabel("Title", { exact: true }).fill("Linked welcome campaign");
  await create.getByLabel("Objective", { exact: true }).fill("Deliver approved guidance");
  await create.getByLabel("Success measure", { exact: true }).fill("Verified welcome delivery");
  await create.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(create).not.toBeVisible();
  await page.reload();
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key);
  const campaign = stored.execution.find(
    (r: { versions: { plan: { title: string } }[] }) =>
      r.versions.at(-1)!.plan.title === "Linked welcome campaign",
  );
  expect(campaign.versions[0].plan.marketing.parentWorkId).toBeTruthy();
  expect(campaign.versions[0].plan.marketing.initiativeId).toBe("p2");
  expect(campaign.versions[0].plan.marketing.cycleId).toBe(stored.state.cycles[0].id);
  expect(campaign.attempts).toHaveLength(0);
});
test("new drafts belong to the selected planning cycle", async ({ page }) => {
  const fixture = deliverySample();
  const cycle = structuredClone(fixture.state.cycles[0]);
  cycle.id = "next-cycle";
  cycle.title = "Next planning cycle";
  cycle.priorities = [];
  cycle.events = [];
  fixture.state.cycles.push(cycle);
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value));
    },
    { key, value: { state: fixture.state, execution: fixture.execution } },
  );
  await open(page);
  await page.getByRole("combobox", { name: "Planning cycle" }).selectOption(cycle.id);
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  const editor = page.getByRole("dialog", { name: "Create draft" });
  await editor.getByLabel("Title", { exact: true }).fill("Next cycle deliverable");
  await editor.getByLabel("Objective", { exact: true }).fill("Prepare the next cycle");
  await editor.getByLabel("Success measure", { exact: true }).fill("Reviewed brief");
  await editor.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(editor).not.toBeVisible();
  await page.reload();
  const stored = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key);
  const record = stored.execution.find(
    (r: { versions: { plan: { title: string } }[] }) =>
      r.versions.at(-1)!.plan.title === "Next cycle deliverable",
  );
  expect(record.versions[0].plan.marketing.cycleId).toBe(cycle.id);
  await expect(page.getByRole("combobox", { name: "Planning cycle" })).toHaveValue(cycle.id);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Next cycle deliverable/ })).toBeVisible();
});
test("asset revision preserves approved placement", async ({ page }) => {
  await open(page, "creative");
  await page.getByRole("button", { name: "Open Welcome email · first practice" }).click();
  await page.getByRole("button", { name: "Edit asset / new version" }).click();
  const editor = page.getByRole("dialog", { name: "Edit asset version" });
  await editor.getByLabel("Copy, script, or email content").fill("Revised welcome message");
  await editor.getByRole("button", { name: "Save new draft version" }).click();
  await expect(editor).not.toBeVisible();
  await expect(
    page.locator(".dl-inspector").getByText("Unreviewed", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Placements", exact: true }).click();
  await expect(page.locator(".dl-inspector")).toContainText("Version 1");
  await page.reload();
  await expect(page.locator(".dl-inspector")).toContainText("Version 1");
});
test("tracking acknowledgment does not resolve or invent freshness", async ({ page }) => {
  await open(page, "live");
  await page.getByRole("button", { name: /Confirm tracking coverage/ }).click();
  await page.getByRole("button", { name: "Acknowledge / assign" }).click();
  const dialog = page.getByRole("dialog", { name: "Acknowledge and assign incident" });
  await dialog.getByLabel("Responsible owner").fill("On-call reviewer");
  await dialog.getByRole("button", { name: "Record", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.locator(".dl-inspector")).toContainText("Acknowledged");
  await expect(page.locator(".dl-inspector")).toContainText("Stale");
  await expect(page.locator(".dl-alerts")).toContainText("1 open incidents");
});
test("review, scoped learning, consequence approval and application", async ({ page }) => {
  await open(page, "review");
  await page.getByRole("button", { name: /A clearer first practice/ }).click();
  await page.getByRole("button", { name: "Review outcome" }).click();
  const review = page.getByRole("dialog", { name: "Review outcome" });
  await review.getByLabel("Review state", { exact: true }).selectOption("Reviewed");
  await review.getByLabel("Data validity").selectOption("Limited");
  await review.getByLabel("Interpretation", { exact: true }).selectOption("Inconclusive");
  await review
    .getByLabel("Interpretation, limitations and next action")
    .fill("Cohort difference is descriptive. Investigate the instruction.");
  for (const check of [
    "I checked measurement and limitations",
    "I compared the result with the original question",
    "I assessed the relevant guardrails",
  ])
    await review.getByLabel(check).check();
  await review.getByRole("button", { name: "Save interpretation" }).click();
  await expect(review).not.toBeVisible();
  await expect(page.locator(".dl-inspector")).toContainText("Reviewed");
  await page.getByRole("button", { name: "Create learning", exact: true }).click();
  const learning = page.getByRole("dialog", { name: "Create draft learning" });
  await learning
    .getByLabel("Precise claim")
    .fill("First-step guidance deserves a controlled follow-up");
  await learning
    .getByLabel("Scope: audience, channel, version, conditions")
    .fill("New learners on the sample landing page");
  await learning
    .getByLabel("Limitations and uncertainty")
    .fill("Non-randomised cohorts; no causal effect established");
  await learning
    .getByLabel("Evidence assessment rationale")
    .fill("This outcome supports investigation");
  await learning.getByRole("button", { name: "Save", exact: true }).click();
  await expect(learning).not.toBeVisible();
  await open(page, "learnings");
  await expect(page.getByRole("button", { name: /First-step guidance deserves/ })).toBeVisible();
  await open(page, "decisions");
  await page.getByRole("button", { name: /Investigate first-step guidance/ }).click();
  await expect(page.getByRole("button", { name: "Approve proposal", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Modify", exact: true }).click();
  const modification = page.getByRole("dialog", { name: "Modify proposal" });
  await modification.getByRole("button", { name: "Save proposal" }).click();
  await expect(modification).not.toBeVisible();
  await page.getByRole("button", { name: "Approve proposal", exact: true }).click();
  const approval = page.getByRole("dialog", { name: "Approve proposal" });
  await approval
    .getByLabel("Decision rationale")
    .fill("Research is appropriate for the uncertainty");
  await approval.getByRole("button", { name: "Record", exact: true }).click();
  await expect(approval).not.toBeVisible();
  await expect(page.locator(".dl-inspector")).toContainText("Not applied");
  await page.getByRole("button", { name: "Apply approved change" }).click();
  await page
    .getByRole("dialog", { name: "Apply approved consequence" })
    .getByRole("button", { name: "Apply once" })
    .click();
  await expect(page.getByRole("dialog", { name: "Apply approved consequence" })).not.toBeVisible();
  await expect(page.locator(".dl-inspector").getByText("Applied", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Open affected record" }).click();
  await expect(
    page.getByRole("heading", { name: "Investigate first-step guidance", exact: true }),
  ).toBeVisible();
});
test("concurrent edits cannot overwrite data and failed saves remain visible", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Create draft" });
  await dialog.getByLabel("Title", { exact: true }).fill("Concurrent draft");
  await dialog.getByLabel("Objective", { exact: true }).fill("Check concurrency");
  await dialog.getByLabel("Success measure", { exact: true }).fill("No overwrite");
  await page.evaluate((k) => {
    const s = JSON.parse(localStorage.getItem(k)!);
    s.state.revision++;
    localStorage.setItem(k, JSON.stringify(s));
  }, key);
  await dialog.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("alert")).toContainText("changed in another tab");
});
test("measurement corrections accept decimals and keep metric labels consistent", async ({
  page,
}) => {
  await open(page, "review");
  await page.getByRole("button", { name: /A clearer first practice/ }).click();
  await page.getByRole("button", { name: "Correct measurement" }).click();
  const form = page.getByRole("dialog", { name: "Correct measurement snapshot" });
  await form.getByLabel("Metric", { exact: true }).fill("Qualified first-practice completion");
  await form.getByLabel("Observed value", { exact: true }).fill("39.5");
  await form.getByLabel("Observed spend (EUR)").fill("520.75");
  const sample = form.getByLabel("Observed sample size");
  await sample.fill("320.5");
  expect(await sample.evaluate((el) => (el as HTMLInputElement).checkValidity())).toBe(false);
  await sample.fill("320");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  await expect(form).not.toBeVisible();
  await expect(page.locator(".dl-table")).toContainText("Qualified first-practice completion");
  await expect(page.locator(".dl-inspector")).toContainText("Qualified first-practice completion");
  await expect(page.locator(".dl-table")).toContainText("39.5%");
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
  expect(stored.state.delivery.measurements).toHaveLength(2);
  expect(stored.state.delivery.measurements.at(-1).value.spendMinor).toBe(52075);
});
test("responsive pages and accessible mobile drawer captures", async ({ page }) => {
  await mkdir(".impeccable/review", { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [1536, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
    for (const tab of [
      "work",
      "experiments",
      "campaigns",
      "creative",
      "live",
      "review",
      "learnings",
      "decisions",
    ]) {
      await open(page, tab);
      await page.screenshot({
        path: `.impeccable/review/delivery-${tab}-${width}.png`,
        fullPage: true,
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      ).toBe(true);
      if (width === 390)
        expect(
          await page
            .locator(".dl-table")
            .evaluateAll((tables) =>
              tables.every((table) => table.getBoundingClientRect().width <= innerWidth),
            ),
        ).toBe(true);
    }
    await open(page, "review");
    await page.getByRole("button", { name: /A clearer first practice/ }).click();
    const dialog = page.locator(".dl-inspector");
    await expect(dialog).toBeVisible();
    await page.screenshot({
      path: `.impeccable/review/delivery-inspector-${width}.png`,
      fullPage: false,
    });
    if (width === 390) {
      expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(true);
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  }
  expect(errors).toEqual([]);
});
