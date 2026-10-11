import { chromium, expect } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const base = process.env.RESEARCH_STUDIO_URL || "http://localhost:4345";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Activity verification only uses a disposable localhost browser context.");
const out = fileURLToPath(new URL("../reports/research-studio/activity", import.meta.url));
const key = "second-brain-next-research-v1";
const checks = [],
  screenshots = [],
  errors = [];
const assert = (value, label) => {
  if (!value) throw Error(label);
  checks.push(label);
  console.log(`PASS ${label}`);
};
const read = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
const ago = (hours) => new Date(Date.now() - hours * 3600000).toISOString();

// Every fixture is visibly labelled. It exists only in contexts owned by this script.
function fixtures(seed) {
  const template = seed.investigations[0];
  const make = (title, objective, hours, draft = false) => {
    const item = structuredClone(template);
    item.id = randomUUID();
    item.brief = {
      title,
      objective,
      document: [{ type: "p", children: [{ text: objective }] }],
      referenceIds: [],
    };
    item.protocol.population = "Enterprise software buyers";
    item.createdAt = ago(hours + 24);
    item.updatedAt = ago(hours);
    item.savedPlanAt = draft ? null : ago(hours);
    item.plan.sources = [];
    item.plan.evidence = [];
    if (draft) item.plan.branches = [];
    for (const branch of item.plan.branches) {
      branch.sourceIds = [];
      branch.question ||= `What evidence answers ${branch.title.toLowerCase()}?`;
    }
    item.revision = 2;
    item.history = [];
    item.future = [];
    item.proposals = [];
    item.messages = [];
    item.chatDraft = { prompt: "", context: "selected", attachmentIds: [] };
    item.runs = [];
    item.activity = [
      event(
        item,
        "investigation.created",
        "Investigation draft created",
        item.createdAt,
        "Brief",
        item.id,
        "Research brief",
        0,
      ),
    ];
    return item;
  };
  const event = (item, kind, title, at, view, objectId, object, revision = 2) => ({
    id: randomUUID(),
    kind,
    title,
    at,
    view,
    objectId,
    object,
    focus: "",
    revision,
    fromRevision: Math.max(0, revision - 1),
    checkpointId: "",
    changes: [],
  });
  const source = (access, title) => ({
    id: randomUUID(),
    title,
    kind: "Document",
    stage: "Assigned",
    url: "",
    type: "Internal document",
    publishedAt: "",
    retrievedAt: "",
    freshness: "",
    access,
    excerpt: "",
    size: 0,
    content: "",
    limitations: "Synthetic browser verification reference.",
  });
  const buyer = make(
    "Buyer landscape",
    "Compare enterprise buying needs, access barriers and alternatives.",
    3,
  );
  buyer.protocol.population = "";
  buyer.brief.document = [
    { type: "h2", sectionKey: "objective", children: [{ text: "Research objective" }] },
    { type: "p", children: [{ text: buyer.brief.objective }] },
    { type: "h2", sectionKey: "background", children: [{ text: "Background and context" }] },
    {
      type: "p",
      children: [
        {
          text: "Enterprise teams need to understand which research tools fit their buying process. Compare access requirements, evaluation steps and alternatives before choosing a direction.",
        },
      ],
    },
    { type: "h2", sectionKey: "questions", children: [{ text: "Research questions" }] },
    { type: "p", children: [{ text: "Which needs matter most during evaluation?" }] },
    { type: "p", children: [{ text: "Where does source access prevent an informed comparison?" }] },
  ];
  buyer.plan.branches[0].question = "";
  buyer.plan.branches[1].corroboration = "";
  const restricted = source("Restricted", "Buyer interview report");
  buyer.plan.sources.push(restricted);
  buyer.plan.branches[0].sourceIds = [restricted.id];
  buyer.activity.push(
    event(
      buyer,
      "source.requirement",
      "Source requirement changed",
      ago(3),
      "Research Plan",
      buyer.plan.branches[0].id,
      buyer.plan.branches[0].title,
    ),
  );
  buyer.activity.at(-1).focus = "sources";
  buyer.activity.at(-1).changes = [
    { field: "Assigned sources", before: "", after: restricted.title },
  ];
  const enterprise = make(
    "Enterprise adoption",
    "Understand how enterprise teams adopt research software.",
    2,
  );
  enterprise.protocol.approach = "Comparative";
  const awaiting = source("Permission required", "Enterprise adoption report");
  enterprise.plan.sources.push(awaiting);
  enterprise.brief.referenceIds = [awaiting.id];
  enterprise.proposals = [
    {
      id: randomUUID(),
      baseRevision: enterprise.revision,
      title: "Strengthen independent validation",
      branchId: enterprise.plan.branches[1].id,
      status: "Pending",
      operations: [
        {
          kind: "validation",
          branchId: enterprise.plan.branches[1].id,
          value: "Require two independent sources for each material claim.",
        },
      ],
    },
  ];
  enterprise.activity.push(
    event(
      enterprise,
      "proposal.ready",
      "Planning proposal ready",
      ago(2),
      "Research Plan",
      enterprise.proposals[0].id,
      enterprise.proposals[0].title,
    ),
  );
  const pricing = make(
    "Pricing sensitivity",
    "Explore willingness to pay and purchasing constraints.",
    27,
  );
  pricing.protocol.population = "Small business owners";
  pricing.protocol.approach = "Quantitative";
  pricing.activity.push(
    event(
      pricing,
      "scope.changed",
      "Research scope updated",
      ago(27),
      "Brief",
      pricing.id,
      "Research protocol",
    ),
  );
  const competitor = make("Competitor research", "", 50, true);
  competitor.protocol.population = "";
  seed.investigations = [buyer, enterprise, pricing, competitor];
  seed.demoLabel = "Demo data · isolated browser fixtures";
  seed.activeId = buyer.id;
  seed.preferences.selectedId = buyer.plan.branches[0].id;
  return { workspace: seed, buyer, enterprise, pricing, competitor, restricted, awaiting };
}

const browser = await chromium.launch({ headless: true });
fs.mkdirSync(out, { recursive: true });
const contexts = [];
async function session(workspace, viewport = { width: 1600, height: 900 }, options = {}) {
  const context = await browser.newContext({
    viewport,
    timezoneId: "Europe/Bucharest",
    ...options,
  });
  contexts.push(context);
  // No production network requests are permitted by this test.
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["localhost", "127.0.0.1"].includes(url.hostname) ||
      ["data:", "blob:"].includes(url.protocol)
      ? route.continue()
      : route.abort();
  });
  if (workspace)
    await context.addInitScript(
      ({ key, workspace }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(workspace));
      },
      { key, workspace },
    );
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  return { context, page };
}
async function brief(page, id) {
  await page.goto(`${base}/preview/research/studio${id ? `?id=${id}&view=Brief` : ""}`);
  await page.getByRole("region", { name: "Research activity", exact: true }).waitFor();
  if (id) await page.getByRole("textbox", { name: "Research brief document" }).waitFor();
}
async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".ia-expansion")].every((e) => e.style.height === "auto"),
  );
}
async function capture(page, name, fullPage = false) {
  const scroll = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(
    () => document.activeElement instanceof HTMLElement && document.activeElement.blur(),
  );
  await settle(page);
  const path = `${out}/${name}.png`;
  await page.screenshot({ path, fullPage, animations: "disabled", caret: "hide" });
  screenshots.push(name + ".png");
  if (fullPage) await page.evaluate(({ x, y }) => window.scrollTo(x, y), scroll);
}
async function activityIntoView(page) {
  await page
    .locator(".ia-workspace")
    .evaluate((element) => element.scrollIntoView({ block: "start" }));
  await settle(page);
}
async function layout(page, mobile, label) {
  const result = await page.locator(".ia-workspace").evaluate((root) => {
    const inbox = root.querySelector(".ia-inbox-section")?.getBoundingClientRect();
    const history = root.querySelector(".ia-history-section")?.getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      nested: [...root.querySelectorAll("*")].filter((e) => {
        const s = getComputedStyle(e);
        return /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1;
      }).length,
      aligned: inbox && history ? Math.abs(inbox.top - history.top) < 2 : true,
      stacked: inbox && history ? history.top >= inbox.bottom - 1 : true,
      ratio: inbox && history ? inbox.width / (inbox.width + history.width) : 0.4,
    };
  });
  assert(!result.overflow, `${label}: no horizontal page overflow`);
  assert(!result.nested, `${label}: no nested activity scrollbar`);
  assert(
    mobile ? result.stacked : result.aligned,
    `${label}: aligned desktop or stacked mobile sections`,
  );
  if (!mobile)
    assert(
      result.ratio >= 0.35 && result.ratio <= 0.45,
      `${label}: approximately 40/60 composition`,
    );
}

try {
  const seedSession = await session();
  const seedPage = seedSession.page;
  await seedPage.goto(`${base}/preview/research`);
  await seedPage
    .getByRole("textbox", { name: "New investigation objective" })
    .fill("[UI fixture] Compare enterprise research adoption, needs and alternatives.");
  await seedPage.getByRole("button", { name: "Design investigation", exact: true }).click();
  await seedPage.getByRole("textbox", { name: "Research brief document" }).waitFor();
  await seedPage
    .getByRole("textbox", { name: "Investigation title" })
    .fill("[UI fixture] Seed investigation");
  await seedPage.getByRole("button", { name: "Build research plan", exact: true }).click();
  await seedPage.getByRole("textbox", { name: "Branch title", exact: true }).waitFor();
  const seed = await read(seedPage);
  assert(
    seed.investigations[0].plan.branches.length === 3,
    "existing Brief generates three real planning branches",
  );
  const f = fixtures(seed);
  const { page } = await session(f.workspace);
  await brief(page, f.buyer.id);
  const inbox = page.locator(".ia-inbox-section"),
    timeline = page.locator(".ia-history-section");
  await expect(inbox.getByLabel("8 outstanding items", { exact: true })).toBeVisible();
  assert(
    (await inbox.locator(".ia-inbox-item").count()) === 3,
    "compact Inbox displays three of eight actual conditions",
  );
  assert(
    (await timeline.locator(".ia-event").count()) === 3,
    "compact History displays three actual timestamped events",
  );
  for (const [width, height] of [
    [1600, 900],
    [1440, 900],
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await capture(page, `brief-populated-${width}`, true);
    await activityIntoView(page);
    await capture(page, `activity-populated-${width}`);
    await layout(page, width < 820, `${width}×${height}`);
  }
  await page.setViewportSize({ width: 1600, height: 900 });
  await activityIntoView(page);
  const firstRow = inbox.locator("[data-activity-row]").first();
  await firstRow.focus();
  await firstRow.press("ArrowDown");
  assert(
    await inbox
      .locator("[data-activity-row]")
      .nth(1)
      .evaluate((e) => e === document.activeElement),
    "arrow keys move between Inbox action rows",
  );
  assert(
    await inbox
      .locator("[data-activity-row]")
      .nth(1)
      .evaluate((e) => getComputedStyle(e).outlineStyle !== "none"),
    "keyboard focus is visible",
  );
  await inbox
    .getByRole("button", {
      name: `Details: Resolve source access for ${f.buyer.brief.title}`,
      exact: true,
    })
    .click();
  await expect(
    inbox.getByText("The item clears when this requirement is satisfied.", { exact: true }),
  ).toBeVisible();
  await capture(page, "activity-selected-1600", true);
  assert(
    (await inbox.locator('.ia-inbox-item[data-selected="true"]').count()) === 1,
    "important row selection identifies one action and exposes its detail",
  );
  await timeline.locator("[data-activity-row]").first().click();
  await expect(timeline.locator(".ia-event-detail")).toBeVisible();
  await capture(page, "activity-expanded-1600", true);
  assert(
    (await timeline.locator("[data-activity-row]").first().getAttribute("aria-expanded")) ===
      "true",
    "timeline details expand with correct semantics",
  );
  const actualTimes = await timeline
    .locator(".ia-event-toggle time")
    .evaluateAll((nodes) => nodes.map((n) => Date.parse(n.dateTime)));
  assert(
    actualTimes.length > 0 && actualTimes.every((v, i) => !i || actualTimes[i - 1] >= v),
    "compact events remain newest first",
  );
  await timeline.getByRole("button", { name: "View all", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Search investigation history" })).toBeVisible();
  assert(
    (await page.locator(".ia-history-table tbody > tr").count()) === 4,
    "full History lists all four saved investigations",
  );
  assert(
    (await page
      .getByRole("group", { name: "Investigation state filters" })
      .getByRole("button", { name: "Running", exact: true })
      .count()) === 0,
    "unavailable execution filters are hidden",
  );
  await activityIntoView(page);
  await capture(page, "history-full-1600", true);
  await page.setViewportSize({ width: 390, height: 844 });
  await activityIntoView(page);
  await capture(page, "history-full-390", true);
  await layout(page, true, "mobile full History");
  await page.setViewportSize({ width: 1600, height: 900 });
  await page
    .getByRole("textbox", { name: "Search investigation history" })
    .fill("enterprise adoption");
  assert(
    (await page.locator(".ia-history-table tbody > tr").count()) === 1,
    "History search matches the correct record",
  );
  await page.getByRole("button", { name: "Clear history search" }).click();
  await page
    .getByRole("group", { name: "Investigation state filters" })
    .getByRole("button", { name: "Drafts", exact: true })
    .click();
  assert(
    (await page.locator(".ia-history-table tbody > tr").count()) === 1,
    "Drafts filter separates briefs from saved plans",
  );
  await page
    .getByRole("group", { name: "Investigation state filters" })
    .getByRole("button", { name: "All", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Sort investigations" }).selectOption("created-asc");
  assert(
    (await page.locator(".ia-record-identity button").first().innerText()) ===
      f.competitor.brief.title,
    "sort by creation date orders oldest first",
  );
  await page.getByRole("combobox", { name: "Sort investigations" }).selectOption("updated-desc");
  assert(
    (await page.locator(".ia-record-identity button").first().innerText()) ===
      f.enterprise.brief.title,
    "sort by update date orders newest first",
  );
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByRole("combobox", { name: "Filter research type" }).selectOption("Quantitative");
  await page.getByRole("button", { name: "Close history filters" }).click();
  assert(
    (await page.locator(".ia-history-table tbody > tr").count()) === 1,
    "research-type filter narrows the saved record list",
  );
  await page.getByRole("button", { name: "Remove Type filter" }).click();
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Filter research scope" })
    .selectOption("Small business owners · Global");
  const pricingDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(f.pricing.updatedAt));
  await page.getByLabel("Updated from", { exact: true }).fill(pricingDate);
  await page.getByLabel("Updated through", { exact: true }).fill(pricingDate);
  await page.getByRole("button", { name: "Close history filters" }).click();
  await expect(page.locator(".ia-history-table tbody > tr")).toHaveCount(1);
  assert(
    (await page.locator(".ia-record-identity button").innerText()) === f.pricing.brief.title,
    "scope and inclusive date filters match the actual saved record",
  );
  await page
    .locator(".ia-active-filters")
    .getByRole("button", { name: "Clear all", exact: true })
    .click();
  await page
    .getByRole("group", { name: "History view" })
    .getByRole("button", { name: "Activity", exact: true })
    .click();
  await expect(page.locator(".ia-event")).toHaveCount(7);
  assert(
    (await page.locator(".ia-day").count()) === 3,
    "full Activity shows all actual events grouped into Today, Yesterday and Earlier",
  );
  await page
    .getByRole("group", { name: "History view" })
    .getByRole("button", { name: "Investigations", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Search investigation history" })
    .fill("no matching fixture");
  await expect(page.getByText("No research matches these filters.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear search & filters" }).click();
  assert(
    (await page.locator(".ia-history-table tbody > tr").count()) === 4,
    "empty filtered results offer a working reset",
  );
  await page
    .getByRole("button", { name: "Resume " + f.competitor.brief.title, exact: true })
    .click();
  await expect(page.getByRole("textbox", { name: "Investigation title" })).toHaveValue(
    f.competitor.brief.title,
  );
  assert(
    new URL(page.url()).searchParams.get("view") === "Brief",
    "Resume opens the correct saved draft",
  );

  await brief(page, f.buyer.id);
  await inbox
    .getByRole("group", { name: "Inbox filters" })
    .getByRole("button", { name: /^Blocked/ })
    .click();
  await expect(inbox.locator(".ia-inbox-item")).toHaveCount(1);
  assert(true, "Blocked filter matches the required restricted reference");
  await inbox
    .getByRole("button", {
      name: `Inspect: Resolve source access for ${f.buyer.brief.title}`,
      exact: true,
    })
    .click();
  await page.getByRole("combobox", { name: "Access permissions", exact: true }).waitFor();
  assert(
    new URL(page.url()).searchParams.get("source") === f.restricted.id,
    "blocker action opens the exact source reference",
  );
  await page
    .getByRole("combobox", { name: "Access permissions", exact: true })
    .selectOption("Public");
  await brief(page, f.buyer.id);
  await expect(
    inbox.getByRole("button", {
      name: `Inspect: Resolve source access for ${f.buyer.brief.title}`,
      exact: true,
    }),
  ).toHaveCount(0);
  assert(true, "restricted source disappears after its access condition is resolved");
  await inbox
    .getByRole("group", { name: "Inbox filters" })
    .getByRole("button", { name: /^All/ })
    .click();
  await expect(inbox.getByLabel("7 outstanding items", { exact: true })).toBeVisible();
  await inbox
    .getByRole("button", {
      name: `Answer: Confirm target population for ${f.buyer.brief.title}`,
      exact: true,
    })
    .click();
  await expect(page.locator("#st-protocol-scope")).toHaveAttribute("open", "");
  await page.getByRole("combobox", { name: "Target population", exact: true }).click();
  await page.getByRole("option", { name: "Enterprise buyers", exact: true }).click();
  await expect(inbox.getByLabel("6 outstanding items", { exact: true })).toBeVisible();
  assert(true, "population action reaches Scope and clears after real input");
  await inbox
    .getByRole("button", {
      name: `Answer: Define the research question for ${f.buyer.brief.title}`,
      exact: true,
    })
    .click();
  await expect(page.getByRole("textbox", { name: "Branch title", exact: true })).toHaveValue(
    f.buyer.plan.branches[0].title,
  );
  await page
    .getByRole("textbox", { name: "Primary research question", exact: true })
    .fill("How do enterprise buyers compare research products?");
  assert(
    new URL(page.url()).searchParams.get("requirement") === "questions",
    "missing question action selects the exact branch requirement",
  );
  await brief(page, f.buyer.id);
  await expect(inbox.getByLabel("5 outstanding items", { exact: true })).toBeVisible();
  await inbox
    .getByRole("button", {
      name: `Answer: Complete validation requirements for ${f.buyer.brief.title}`,
      exact: true,
    })
    .click();
  await expect(page.getByRole("textbox", { name: "Branch title", exact: true })).toHaveValue(
    f.buyer.plan.branches[1].title,
  );
  assert(
    new URL(page.url()).searchParams.get("requirement") === "validation",
    "validation action selects its branch and requirement disclosure",
  );
  await brief(page, f.buyer.id);
  await inbox
    .getByRole("group", { name: "Inbox filters" })
    .getByRole("button", { name: /^Ready/ })
    .click();
  await inbox
    .getByRole("button", {
      name: `Review: Review planning proposal for ${f.enterprise.brief.title}`,
      exact: true,
    })
    .click();
  await expect(page.getByRole("button", { name: "Apply", exact: true })).toBeVisible();
  assert(
    new URL(page.url()).searchParams.get("review") === f.enterprise.proposals[0].id,
    "review action opens the exact proposal and preview",
  );
  await page.getByRole("button", { name: "Apply", exact: true }).click();
  const applied = (await read(page)).investigations.find((i) => i.id === f.enterprise.id);
  assert(
    applied.proposals[0].status === "Applied" &&
      applied.activity.some((e) => e.kind === "proposal.applied"),
    "review applies real changes and records their outcome",
  );
  await brief(page, f.enterprise.id);
  await inbox
    .getByRole("group", { name: "Inbox filters" })
    .getByRole("button", { name: /^Ready/ })
    .click();
  await expect(inbox.locator(".ia-inbox-item")).toHaveCount(0);
  assert(true, "applied proposal leaves the Ready Inbox");
  await inbox
    .getByRole("group", { name: "Inbox filters" })
    .getByRole("button", { name: /^All/ })
    .click();
  await inbox.getByRole("button", { name: "View all", exact: true }).click();
  await page.getByRole("textbox", { name: "Search inbox" }).fill("enterprise adoption");
  await inbox
    .getByRole("button", {
      name: `Inspect: Confirm source access for ${f.enterprise.brief.title}`,
      exact: true,
    })
    .click();
  assert(
    new URL(page.url()).searchParams.get("source") === f.awaiting.id,
    "awaiting-access request opens its exact source",
  );
  await brief(page, f.competitor.id);
  await inbox.getByRole("button", { name: "View all", exact: true }).click();
  await page.getByRole("textbox", { name: "Search inbox" }).fill("competitor research");
  await inbox
    .getByRole("button", {
      name: `Answer: Define the research objective for ${f.competitor.brief.title}`,
      exact: true,
    })
    .click();
  await expect(page.getByRole("textbox", { name: "Investigation title" })).toHaveValue(
    f.competitor.brief.title,
  );
  await page
    .getByRole("textbox", { name: "Research brief document" })
    .fill("Compare competitors using independently inspectable evidence.");
  assert(
    (await read(page)).investigations
      .find((i) => i.id === f.competitor.id)
      .brief.objective.includes("Compare competitors"),
    "objective attention action keeps the existing rich editor functional",
  );

  await brief(page, f.enterprise.id);
  await page.getByRole("button", { name: "Review plan", exact: true }).click();
  await page.getByRole("button", { name: "Save research plan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Save research plan", exact: true })).toHaveCount(
    0,
  );
  const saved = (await read(page)).investigations.find((i) => i.id === f.enterprise.id);
  assert(
    saved.activity.at(-1).kind === "plan.saved",
    "explicit Save research plan adds a timestamped save event",
  );
  assert(saved.runs.length === 0, "saving a local plan creates no invented execution run");
  await page.reload();
  await page.getByRole("region", { name: "Research activity", exact: true }).waitFor();
  assert(
    (await read(page)).investigations.find((i) => i.id === f.enterprise.id).activity.at(-1).id ===
      saved.activity.at(-1).id,
    "activity event identity persists after reload",
  );
  await page
    .locator(".ia-history-section")
    .getByRole("button", { name: "View all", exact: true })
    .click();
  await page
    .getByRole("button", { name: `Revision audit for ${f.enterprise.brief.title}`, exact: true })
    .click();
  await expect(
    page.getByRole("region", { name: `Revision audit: ${f.enterprise.brief.title}`, exact: true }),
  ).toBeVisible();
  await page
    .locator(".ia-audit")
    .getByRole("textbox", { name: "Search audit history" })
    .fill("Plan saved");
  await page.locator(".ia-audit").getByRole("button", { name: "Plan saved", exact: true }).click();
  const expandedSaveTime = page.locator(".ia-audit-table time");
  await expect(expandedSaveTime).toBeVisible();
  assert(
    (await expandedSaveTime.getAttribute("datetime")) === saved.activity.at(-1).at,
    "expanding an audit event retains its exact recorded timestamp",
  );
  await page
    .getByRole("button", {
      name: `Inspect recorded revision ${saved.activity.at(-1).fromRevision}`,
      exact: false,
    })
    .click();
  await expect(page.getByRole("region", { name: /^Recorded revision/ })).toBeVisible();
  assert(
    await page
      .locator(".ia-snapshot")
      .innerText()
      .then((s) => s.includes(f.enterprise.brief.title)),
    "audit opens the proper retained revision snapshot",
  );
  await activityIntoView(page);
  await capture(page, "history-audit-1600", true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(expandedSaveTime).toBeVisible();
  const mobileAudit = await page.evaluate(() => ({
    width: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    timeRight: document.querySelector(".ia-audit-table time").getBoundingClientRect().right,
  }));
  assert(
    mobileAudit.documentWidth <= mobileAudit.width && mobileAudit.timeRight <= mobileAudit.width,
    "phone audit keeps its expanded event timestamp visible without horizontal overflow",
  );
  await capture(page, "history-audit-390", true);
  await page.setViewportSize({ width: 1600, height: 900 });

  const clear = structuredClone(f.workspace);
  clear.investigations = [structuredClone(f.pricing)];
  clear.activeId = f.pricing.id;
  const clearSession = await session(clear);
  await brief(clearSession.page, clear.activeId);
  await expect(
    clearSession.page.getByText("Nothing needs your attention.", { exact: true }),
  ).toBeVisible();
  await activityIntoView(clearSession.page);
  await capture(clearSession.page, "activity-empty-inbox-1600", true);
  assert(
    (await clearSession.page.locator(".ia-event").count()) > 0,
    "empty Inbox retains existing real History",
  );
  const emptySession = await session();
  await brief(emptySession.page);
  await expect(
    emptySession.page.getByText("No investigations yet.", { exact: true }),
  ).toBeVisible();
  await activityIntoView(emptySession.page);
  await capture(emptySession.page, "activity-both-empty-1600", true);
  await emptySession.page
    .getByRole("button", { name: "Start a research brief", exact: true })
    .click();
  await expect(
    emptySession.page.getByRole("textbox", { name: "Research brief document" }),
  ).toBeVisible();
  assert(true, "empty History has a working start-brief action");
  const touch = await session(
    f.workspace,
    { width: 390, height: 844 },
    { hasTouch: true, reducedMotion: "reduce" },
  );
  await brief(touch.page, f.buyer.id);
  await activityIntoView(touch.page);
  await touch.page.locator(".ia-inbox-details").first().tap();
  await expect(touch.page.locator(".ia-inbox-detail")).toBeVisible();
  assert(
    (await touch.page
      .locator(".ia-inbox-details")
      .first()
      .evaluate((e) => e.getBoundingClientRect().height)) >= 40,
    "touch detail controls provide adequate hit targets",
  );
  assert(
    (await touch.page
      .locator(".ia-inbox-open")
      .first()
      .evaluate((e) => getComputedStyle(e).transitionDuration)) === "0s",
    "reduced-motion preference removes row transitions",
  );
  const loadingSession = await session(f.workspace);
  let releaseHydration;
  const hydrationGate = new Promise((resolve) => {
    releaseHydration = resolve;
  });
  await loadingSession.context.route("**/_next/static/chunks/**", async (route) => {
    if (route.request().resourceType() === "script") await hydrationGate;
    await route.continue();
  });
  try {
    await loadingSession.page.goto(`${base}/preview/research/studio?id=${f.buyer.id}`, {
      waitUntil: "commit",
    });
    await expect(
      loadingSession.page
        .locator(".st-studio-loading, .st-empty")
        .filter({ hasText: /Restoring|Opening/ }),
    ).toBeVisible();
    await capture(loadingSession.page, "activity-loading-1600", true);
    assert(true, "initial loading state preserves an honest restoring-workspace message");
  } finally {
    releaseHydration();
  }
  await expect(
    loadingSession.page.getByRole("region", { name: "Research activity", exact: true }),
  ).toBeVisible();
  await expect(
    loadingSession.page.getByLabel("8 outstanding items", { exact: true }),
  ).toBeVisible();
  assert(true, "loading resolves to the actual persisted conditions");
  const failureSession = await session(f.workspace);
  await brief(failureSession.page, f.buyer.id);
  await failureSession.page.evaluate((key) => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key && !window.activityTestAllowSave)
        throw new DOMException("Disposable test quota reached", "QuotaExceededError");
      return original.call(this, name, value);
    };
  }, key);
  await failureSession.page.getByRole("button", { name: "Review plan", exact: true }).click();
  await failureSession.page
    .getByRole("button", { name: "Save research plan", exact: true })
    .click();
  await expect(failureSession.page.locator(".st-preflight-sheet")).toBeVisible();
  await expect(failureSession.page.locator(".st-notice")).toContainText(
    "Your edits remain in this tab",
  );
  assert(
    await failureSession.page
      .locator(".st-preflight-sheet")
      .innerText()
      .then((s) => s.includes("Your edits remain in this tab")),
    "failed persistence keeps the save review open and exposes recoverable error state",
  );
  await capture(failureSession.page, "activity-save-error-1600", true);
  await failureSession.page.getByRole("button", { name: "Close preflight", exact: true }).click();
  await failureSession.page.evaluate(() => {
    window.activityTestAllowSave = true;
  });
  await failureSession.page.getByRole("button", { name: "Retry save", exact: true }).click();
  await expect(failureSession.page.locator(".st-notice")).toHaveCount(0);
  assert(
    (await read(failureSession.page)).investigations
      .find((i) => i.id === f.buyer.id)
      .activity.filter((e) => e.kind === "plan.saved").length === 0,
    "failed plan save leaves no invented success event after draft recovery",
  );
  await failureSession.page.getByRole("button", { name: "Review plan", exact: true }).click();
  await failureSession.page
    .getByRole("button", { name: "Save research plan", exact: true })
    .click();
  assert(
    (await read(failureSession.page)).investigations
      .find((i) => i.id === f.buyer.id)
      .activity.filter((e) => e.kind === "plan.saved").length === 1,
    "successful plan-save retry records exactly one confirmed milestone",
  );
  assert(errors.length === 0, "all tested browser sessions have no uncaught application errors");
} catch (error) {
  const failedPage = contexts.at(-1)?.pages().at(-1);
  if (failedPage) {
    await failedPage.screenshot({
      path: `${out}/browser-failure-view.png`,
      fullPage: true,
      animations: "disabled",
    });
    fs.writeFileSync(
      `${out}/browser-failure-view.txt`,
      await failedPage.locator("body").innerText(),
    );
  }
  fs.writeFileSync(
    `${out}/browser-failure.json`,
    JSON.stringify({ message: String(error), checks, errors }, null, 2),
  );
  throw error;
} finally {
  fs.writeFileSync(
    `${out}/browser-checks.json`,
    JSON.stringify(
      {
        url: base,
        fixtureBoundary:
          "Isolated localhost contexts, labelled synthetic records, external network blocked",
        checks,
        screenshots,
        errors,
      },
      null,
      2,
    ),
  );
  await Promise.all(contexts.map((context) => context.close()));
  await browser.close();
}
