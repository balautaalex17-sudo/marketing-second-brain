import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

const baseUrl = process.env.MEASUREMENT_E2E_BASE_URL;
const businessId = process.env.MEASUREMENT_E2E_BUSINESS_ID;
const eventName = process.env.MEASUREMENT_E2E_EVENT_NAME;
const ownerEmail = process.env.MEASUREMENT_E2E_OWNER_EMAIL;
const ownerPassword = process.env.MEASUREMENT_E2E_OWNER_PASSWORD;
const viewerEmail = process.env.MEASUREMENT_E2E_VIEWER_EMAIL;
const viewerPassword = process.env.MEASUREMENT_E2E_VIEWER_PASSWORD;
const configured = Boolean(
  baseUrl &&
  businessId &&
  eventName &&
  ownerEmail &&
  ownerPassword &&
  viewerEmail &&
  viewerPassword,
);

async function signIn(page: Page, email: string, password: string, nextPath: string) {
  await page.goto(`/login?next=${encodeURIComponent(nextPath)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(new RegExp(`${nextPath.replaceAll("/", "\\/")}`));
}

test.describe.serial("Measurement M2 staging workflow", () => {
  test.skip(!configured, "Requires an authorized M1/M2 staging deployment and role credentials.");

  test("owner validates, reviews, commits, assesses quality, and creates a snapshot", async ({
    page,
  }) => {
    const measurementPath = `/app/businesses/${businessId}/measurement`;
    await signIn(page, ownerEmail!, ownerPassword!, measurementPath);
    await expect(page.getByText("Business Measurement", { exact: true })).toBeVisible();

    const now = new Date();
    const received = new Date(now.valueOf() + 1000);
    const file = JSON.stringify([
      {
        record_id: randomUUID(),
        source_record_id: `m2-e2e-${randomUUID()}`,
        event_name: eventName,
        occurred_at: now.toISOString(),
        received_at: received.toISOString(),
        user_id: `m2-user-${randomUUID()}`,
      },
      {
        record_id: randomUUID(),
        source_record_id: `m2-invalid-${randomUUID()}`,
        event_name: eventName,
        occurred_at: "not-an-iso-time",
        received_at: received.toISOString(),
      },
    ]);
    await page.getByLabel("Select file").setInputFiles({
      name: "measurement-m2-event.json",
      mimeType: "application/json",
      buffer: Buffer.from(file),
    });
    await expect(page.getByRole("heading", { name: "Column preview" })).toBeVisible();

    const definition = page.getByLabel("Approved event definition");
    const option = definition.locator("option").filter({ hasText: eventName! }).first();
    const definitionId = await option.getAttribute("value");
    expect(definitionId).toBeTruthy();
    await definition.selectOption(definitionId!);
    await page.getByLabel("Import idempotency key").fill(`m2-browser-${randomUUID()}`);
    await page.getByRole("button", { name: "Validate rows" }).click();

    await expect(page.getByText("Rows were staged and validated")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Accepted rows" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Rejected rows" })).toBeVisible();
    await expect(page.getByText("M0_SCHEMA_INVALID", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /Commit 1 accepted row/ }).click();

    await expect(page.getByText("Accepted rows were committed")).toBeVisible();
    await expect(page.locator("table code").first()).toHaveText(/[0-9a-f-]{36}/);
    await page.getByLabel("Create an immutable Measurement snapshot after the assessment").check();
    await page.getByRole("button", { name: "Create quality assessment" }).click();
    await expect(page.getByText("immutable snapshot was created")).toBeVisible();
  });

  test("viewer sees completed results without upload or commit controls", async ({ page }) => {
    const measurementPath = `/app/businesses/${businessId}/measurement`;
    await signIn(page, viewerEmail!, viewerPassword!, measurementPath);

    await expect(page.getByRole("heading", { name: "Read-only access" })).toBeVisible();
    await expect(page.getByLabel("Select file")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Commit .* accepted row/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Review rows" }).first()).toBeVisible();
  });
});
