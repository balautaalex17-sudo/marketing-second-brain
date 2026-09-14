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
  await page.goto(`${base}/execution?view=queue`);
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
  await page.goto(`${base}/execution?view=queue`);
  await page.getByRole("button", { name: "New thread", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Start a new organic thread" })
    .fill("Check offer consistency");
  await page.getByRole("button", { name: "Create thread", exact: false }).click();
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
  await page.goto(`${base}/execution?view=queue`);
  await expect(page.getByText("Saved execution data is invalid.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "New thread" })).toBeDisabled();
  expect(
    await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:execution:v1")),
  ).toBe('{"bad":true}');
});

for (const width of [1440, 390])
  test(`new work opens the shared thread composer; outcomes stay focused at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${base}/execution?view=queue&lane=paid&app=google`);
    const before = await page.evaluate(() =>
      localStorage.getItem("operator-desk:fieldwork:execution:v1"),
    );
    const views = page.getByRole("navigation", { name: "Execution views" });
    for (const view of ["Campaigns", "Experiments", "Reviews", "Results", "Queue"]) {
      const tab = views.getByRole("link", { name: view, exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("combobox", { name: "Work type", exact: true })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "New thread", exact: true })).toHaveCount(
        view === "Results" || view === "Reviews" ? 0 : 1,
      );
      await expect(
        page.getByRole("button", { name: "Bring earlier saved study drafts into Execution" }),
      ).toHaveCount(view === "Queue" ? 1 : 0);
    }
    await page.getByRole("button", { name: "New thread", exact: true }).click();
    const prompt = page.getByRole("textbox", { name: "Start a new paid media thread" });
    await expect(prompt).toBeFocused();
    await expect(page.getByRole("heading", { name: "What should we work on?" })).toBeVisible();
    await expect(page).toHaveURL(/view=threads&lane=paid&compose=1&app=google/);
    expect(
      await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:execution:v1")),
    ).toBe(before);
    await page.getByRole("button", { name: "Check performance", exact: true }).click();
    await prompt.fill("Review paid campaign performance");
    await page.getByRole("button", { name: "Create thread", exact: false }).click();
    await expect(page).toHaveURL(/view=threads&lane=paid&record=.*app=google/);
    await expect(page).not.toHaveURL(/compose=/);
    await expect(
      page.getByRole("heading", { name: "Review paid campaign performance", exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Review paid campaign performance", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Open plan", exact: false }).click();
    await expect(page.locator(".ex-record-head")).toContainText("Monitoring · Version 1");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
      true,
    );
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
  await page.goto(`${base}/execution?view=queue`);
  await page
    .getByRole("button", { name: "Bring earlier saved study drafts into Execution" })
    .click();
  await expect(page.getByRole("status")).toContainText("Imported 1");
  expect(
    await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:synthetic-drafts:v1")),
  ).toBe(legacy);
});

test("organic video thread expands production and app steps; replay never changes the record", async ({
  page,
}) => {
  await page.goto(`${base}/execution`);
  await expect(
    page
      .getByRole("navigation", { name: "Execution media" })
      .getByRole("link", { name: /Organic/ }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Video & social", exact: true }).click();
  await page
    .getByLabel("Start a new organic thread")
    .fill("Prepare a clear desk-kit product video");
  await page.getByRole("button", { name: "Create thread", exact: true }).click();
  await expect(page.locator(".xt-thread-header h2")).toHaveText(
    "Prepare a clear desk-kit product video",
  );
  await expect(page.getByText("No rendered video file attached.", { exact: false })).toBeVisible();
  await page.locator("summary").filter({ hasText: "Schedule & publish to each app" }).click();
  const publishing = page.locator(".xt-step").filter({ hasText: "Schedule & publish to each app" });
  for (const app of ["Instagram Reels", "TikTok", "YouTube Shorts"])
    await expect(publishing.getByText(app, { exact: true })).toBeVisible();
  const before = await page.evaluate(() =>
    localStorage.getItem("operator-desk:fieldwork:execution:v1"),
  );
  await page.getByRole("button", { name: "Watch demo replay" }).click();
  await expect
    .poll(async () => (await page.locator(".xt-stream").innerText()).length)
    .toBeGreaterThan(20);
  await page.getByRole("button", { name: "Pause replay" }).click();
  await expect(page.locator(".xt-caret")).toHaveCount(0);
  const paused = await page.locator(".xt-stream").innerText();
  await page.waitForTimeout(180); // Verify the pause actually stops progressive text.
  expect(await page.locator(".xt-stream").innerText()).toBe(paused);
  expect(
    await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:execution:v1")),
  ).toBe(before);
  await page.getByRole("button", { name: "Close replay" }).click();
  await page.getByRole("link", { name: "Open plan", exact: false }).click();
  await expect(page.getByRole("button", { name: "Edit as new version" })).toBeVisible();
});

test("paid performance thread persists its lane and unknown statistics", async ({ page }) => {
  await page.goto(`${base}/execution?lane=paid`);
  await expect(
    page
      .getByRole("navigation", { name: "Execution media" })
      .getByRole("link", { name: /Paid media/ }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Check performance", exact: true }).click();
  await page.locator(".xt-app-picker summary").click();
  await page.getByRole("checkbox", { name: "TikTok Ads", exact: true }).check();
  await page.getByRole("button", { name: "Create thread", exact: true }).click();
  await expect(page).toHaveURL(/lane=paid.*record=/);
  const stats = page
    .locator(".xt-step")
    .filter({ hasText: "Collect stats & check measurement quality" });
  await expect(stats).toHaveAttribute("open", "");
  await expect(
    stats.getByText("Unknown; no attributed outcome data", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(page.locator(".xt-thread-header h2")).toContainText("Check performance");
  await page.locator("summary").filter({ hasText: "Schedule & publish to each app" }).click();
  await expect(
    page
      .locator(".xt-step")
      .filter({ hasText: "Schedule & publish to each app" })
      .getByText("TikTok Ads", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Execution media" })
    .getByRole("link", { name: /Organic/ })
    .click();
  await expect(
    page
      .getByRole("navigation", { name: "Execution threads" })
      .getByRole("link", { name: /Check performance/ }),
  ).toHaveCount(0);
});

test("thread accordions work with keyboard and reduced motion keeps the full explanation visible", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${base}/execution`);
  const disclosure = page
    .locator("summary")
    .filter({ hasText: "Collect stats & check measurement quality" });
  await disclosure.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Unknown; no attributed outcome data", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Unknown; no attributed outcome data", { exact: true }),
  ).not.toBeVisible();
  await page.getByRole("button", { name: "Watch demo replay" }).click();
  await expect(page.locator(".xt-stream")).toContainText("requirements need attention");
  await expect(page.locator(".xt-caret")).toHaveCount(0);
});

test("a failed thread save retains the prompt and never claims a successful creation", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Unavailable", "QuotaExceededError");
    };
  });
  await page.goto(`${base}/execution`);
  await page.getByRole("button", { name: "Video & social", exact: true }).click();
  await page.getByLabel("Start a new organic thread").fill("Keep this video brief if saving fails");
  await page.getByRole("button", { name: "Create thread", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Your change was not saved");
  await expect(page.getByLabel("Start a new organic thread")).toHaveValue(
    "Keep this video brief if saving fails",
  );
  await expect(page).not.toHaveURL(/record=/);
});

test("app filter persists through threads, details, all views and reload without changing data", async ({
  page,
}) => {
  await page.goto(`${base}/execution?lane=paid`);
  await page.getByRole("button", { name: "Check performance", exact: true }).click();
  await page.getByLabel("Start a new paid media thread").fill("Google campaign check");
  await page.locator(".xt-app-picker summary").click();
  await page.getByRole("checkbox", { name: "Meta Ads", exact: true }).uncheck();
  await page.getByRole("button", { name: "Create thread", exact: true }).click();
  await expect(page.locator(".xt-thread-header h2")).toHaveText("Google campaign check");
  const before = await page.evaluate(() =>
    localStorage.getItem("operator-desk:fieldwork:execution:v1"),
  );
  await page.getByRole("combobox", { name: "Filter by app", exact: true }).selectOption("google");
  await expect(
    page.getByRole("navigation", { name: "Execution threads" }).getByRole("link"),
  ).toHaveCount(1);
  await expect(page.locator(".xt-thread-header h2")).toHaveText("Google campaign check");
  await page.getByRole("link", { name: "Open plan", exact: false }).click();
  await expect(page).toHaveURL(/app=google/);
  await section(page, "Run");
  await expect(page).toHaveURL(/app=google/);
  for (const view of ["Queue", "Campaigns", "Experiments", "Reviews", "Results", "Threads"]) {
    await page
      .getByRole("navigation", { name: "Execution views" })
      .getByRole("link", { name: view, exact: true })
      .click();
    await expect(
      page
        .getByRole("navigation", { name: "Execution views" })
        .getByRole("link", { name: view, exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(page).toHaveURL(new RegExp(`view=${view.toLowerCase()}.*app=google`));
    await expect(page.getByRole("combobox", { name: "Filter by app", exact: true })).toHaveValue(
      "google",
    );
    await expect(page).toHaveURL(/app=google/);
  }
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Filter by app", exact: true })).toHaveValue(
    "google",
  );
  await page
    .getByRole("navigation", { name: "Execution media" })
    .getByRole("link", { name: /Organic/ })
    .click();
  await expect(
    page.getByText("No work is planned for Google in Organic.", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".xt-thread-header")).toHaveCount(0);
  await page.getByRole("link", { name: "Clear app filter", exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Filter by app", exact: true })).toHaveValue(
    "all",
  );
  await expect(
    page.getByRole("navigation", { name: "Execution threads" }).getByRole("link"),
  ).toHaveCount(3);
  expect(
    await page.evaluate(() => localStorage.getItem("operator-desk:fieldwork:execution:v1")),
  ).toBe(before);
});

test("mobile app filter includes asset destinations and supports a direct results bookmark", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto(`${base}/execution?view=queue&lane=organic&app=meta`);
  await expect(page.getByRole("list", { name: "Queue records" }).getByRole("listitem")).toHaveCount(
    1,
  );
  await expect(
    page.getByRole("link", { name: "Compare two offer messages", exact: false }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Execution views" })
    .getByRole("link", { name: "Results", exact: true })
    .click();
  await expect(
    page
      .getByRole("navigation", { name: "Execution views" })
      .getByRole("link", { name: "Results", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.reload();
  await expect(page.getByRole("list", { name: "Results records" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Filter by app", exact: true })).toHaveValue(
    "meta",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.screenshot({
    path: "reports/execution/app-filter-390.png",
    fullPage: true,
    caret: "initial",
  });
});
