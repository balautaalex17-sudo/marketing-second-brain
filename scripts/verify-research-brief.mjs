import { chromium, expect } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const base = process.env.RESEARCH_STUDIO_URL || "http://localhost:4345";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Brief verification requires a disposable localhost context.");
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
const active = async (page) => {
  const workspace = await read(page);
  return workspace.investigations.find((i) => i.id === workspace.activeId);
};
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  timezoneId: "Europe/Bucharest",
});
await context.route("**/*", (route) => {
  const url = new URL(route.request().url());
  return ["localhost", "127.0.0.1"].includes(url.hostname) ||
    ["data:", "blob:"].includes(url.protocol)
    ? route.continue()
    : route.abort();
});
const page = await context.newPage();
page.on("pageerror", (error) => errors.push(error.message));
async function capture(name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    window.scrollTo(0, 0);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await page.screenshot({ path: `${out}/${name}.png`, fullPage: true, animations: "disabled" });
  screenshots.push(`${name}.png`);
}
async function brief(id) {
  await page.goto(`${base}/preview/research/studio?id=${id}&view=Brief`);
  await page.getByRole("textbox", { name: "Research brief document" }).waitFor();
}
async function section(title, text) {
  await page.getByRole("button", { name: "Insert research section" }).click();
  await page.getByRole("combobox", { name: "Search research sections" }).fill(title);
  await page.getByRole("option", { name: new RegExp(title) }).click();
  await expect(page.getByRole("textbox", { name: "Research brief document" })).toBeFocused();
  if (text) await page.keyboard.insertText(text);
}
async function storedFile(fileKey) {
  return page.evaluate(async (fileKey) => {
    const request = indexedDB.open("second-brain-studio-files", 1);
    const database = await new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      const request = database.transaction("files", "readonly").objectStore("files").get(fileKey);
      const blob = await new Promise((resolve, reject) => {
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      return blob instanceof Blob ? await blob.text() : null;
    } finally {
      database.close();
    }
  }, fileKey);
}
try {
  await page.goto(`${base}/preview/research`);
  await page
    .getByRole("textbox", { name: "New investigation objective" })
    .fill("Compare how enterprise teams evaluate research software.");
  await page.getByRole("button", { name: "Design investigation", exact: true }).click();
  const editor = page.getByRole("textbox", { name: "Research brief document" });
  await editor.waitFor();
  await page
    .getByRole("textbox", { name: "Investigation title" })
    .fill("Enterprise research brief");
  const seed = await read(page);
  const item = seed.investigations[0];
  const reference = structuredClone(item);
  reference.id = randomUUID();
  reference.brief.title = "Buyer interviews";
  reference.brief.objective = "Collect the buying context from customer interviews.";
  reference.brief.document = [{ type: "p", children: [{ text: reference.brief.objective }] }];
  reference.activity = [];
  reference.history = [];
  reference.future = [];
  seed.investigations.push(reference);
  seed.demoLabel = "Demo data · isolated browser fixtures";
  item.brief.objective = "";
  item.brief.document = [{ type: "p", children: [{ text: "" }] }];
  await page.evaluate(({ key, seed }) => localStorage.setItem(key, JSON.stringify(seed)), {
    key,
    seed,
  });
  await brief(item.id);
  await expect(
    page.getByRole("button", { name: "Build research plan", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByText("Add an objective to build your research plan.", { exact: true }),
  ).toBeVisible();
  assert((await editor.count()) === 1, "one authoritative rich brief document in the empty state");
  assert(
    (await page.getByRole("toolbar", { name: "Selection formatting" }).count()) === 0,
    "formatting controls are hidden without a text selection",
  );
  await capture("brief-empty-1440");
  await editor.fill("Compare enterprise buying needs and access barriers.");
  await editor.press("Control+Home");
  await editor.press("Control+Shift+End");
  await expect(page.getByRole("toolbar", { name: "Selection formatting" })).toBeVisible();
  await page.getByRole("button", { name: "Bold selected text" }).click();
  await page.getByRole("button", { name: "Italic selected text" }).click();
  await page.getByRole("button", { name: "Underline selected text" }).click();
  await expect.poll(async () => (await active(page)).brief.document[0].children[0].bold).toBe(true);
  const marks = (await active(page)).brief.document[0].children[0];
  assert(
    marks.bold && marks.italic && marks.underline,
    "selection toolbar applies all three rich-text marks to persisted text",
  );
  await editor.press("Alt+F10");
  assert(
    await page
      .getByRole("button", { name: "Bold selected text" })
      .evaluate((e) => e === document.activeElement),
    "keyboard shortcut reaches the selection toolbar",
  );
  await capture("brief-selected-text-1440");
  await editor.press("Control+End");
  await editor.press("Enter");
  await editor.press("/");
  const command = page.getByRole("combobox", { name: "Search research sections" });
  await command.fill("Background");
  await command.press("ArrowDown");
  await command.press("Enter");
  await expect(editor).toBeFocused();
  await page.keyboard.insertText(
    "Enterprise teams compare research tools before committing to a procurement decision.",
  );
  await expect
    .poll(async () => JSON.stringify((await active(page)).brief.document))
    .toContain("procurement decision");
  assert(
    (await active(page)).brief.document.some(
      (b) => b.sectionKey === "background" && b.type === "h2",
    ),
    "slash command inserts an optional section and restores the writing caret",
  );
  await section("Research objective");
  assert(
    (await active(page)).brief.document.filter(
      (b) => b.sectionKey === "objective" && b.type === "h2",
    ).length === 1,
    "objective section wraps the existing objective without duplicating it",
  );
  await editor.press("Control+End");
  await section("Research questions", "Which needs drive an enterprise evaluation?");
  await editor.press("Enter");
  await page.keyboard.insertText("Where does source access limit comparison?");
  await section("Hypotheses", "Access requirements influence which tools enter a shortlist.");
  await section("Assumptions", "Interviewees participate in buying decisions.");
  await section(
    "Constraints and exclusions",
    "Exclude unverified claims and unsupported pricing estimates.",
  );
  await section(
    "Expected research outcomes",
    "A comparison supported by inspectable source material.",
  );
  await expect
    .poll(
      async () =>
        (await active(page)).brief.document.filter((b) => b.sectionKey && b.type === "h2").length,
    )
    .toBe(7);
  assert(true, "all seven optional research sections accept content within the same document");
  assert(
    (await active(page)).brief.objective === "Compare enterprise buying needs and access barriers.",
    "section editing preserves the authoritative objective and its original paragraph",
  );
  const before = (await active(page)).brief.document.length;
  await section("Hypotheses");
  assert(
    (await active(page)).brief.document.length === before,
    "choosing an existing section navigates to it without making a duplicate",
  );
  await editor.press("Control+End");
  await editor.press("Enter");
  await page.keyboard.type("Review https://example.test/research and analyst@example.test");
  assert(
    (await page.getByRole("combobox", { name: "Search research sections" }).count()) === 0 &&
      (await page.getByRole("combobox", { name: "Search saved research references" }).count()) ===
        0,
    "URL slashes and email at-signs stay literal text",
  );
  await page.keyboard.insertText(" ");
  await editor.press("@");
  const mention = page.getByRole("combobox", { name: "Search saved research references" });
  await mention.fill("Buyer interviews");
  await mention.press("Enter");
  await expect
    .poll(async () => (await active(page)).brief.referenceIds.includes(reference.id))
    .toBe(true);
  await expect
    .poll(async () => JSON.stringify((await active(page)).brief.document))
    .toContain(reference.id);
  assert(true, "inline mention and its saved-research ID are persisted together");
  await capture("brief-mentions-1440");
  await editor.press("Control+End");
  await editor.press("/");
  await page.getByRole("combobox", { name: "Search research sections" }).press("Escape");
  await expect(editor).toBeFocused();
  await page.keyboard.insertText(" Context remains editable.");
  await expect
    .poll(async () => JSON.stringify((await active(page)).brief.document))
    .toContain("Context remains editable");
  assert(true, "Escape from the command picker returns focus to the saved caret");
  await capture("brief-editor-active-1440");

  const text =
    "Synthetic interview context for local UI verification.\nBuying needs: traceable evidence and source access.\n";
  const transfer = await page.evaluateHandle(() => {
    const transfer = new DataTransfer();
    transfer.items.add(
      new File(["Synthetic drag context"], "drag-context.txt", { type: "text/plain" }),
    );
    return transfer;
  });
  const dropzone = page.getByRole("region", { name: "Brief context and attachments", exact: true });
  await dropzone.dispatchEvent("dragenter", { dataTransfer: transfer });
  await expect(page.getByText("Drop to attach to this brief", { exact: true })).toBeVisible();
  assert(true, "dragging a supported file exposes precise attachment feedback");
  await capture("brief-drag-drop-1440");
  await dropzone.dispatchEvent("dragleave", { dataTransfer: transfer });
  await expect(page.getByText("Drop to attach to this brief", { exact: true })).toHaveCount(0);
  await transfer.dispose();
  // Hold actual text-file reading only in this disposable page to inspect the real pending state.
  await page.evaluate(() => {
    const original = File.prototype.text;
    File.prototype.text = async function () {
      if (this.name === "interview-context.txt")
        await new Promise((resolve) => {
          window.releaseFixtureRead = resolve;
        });
      return original.call(this);
    };
    window.restoreFixtureRead = () => {
      File.prototype.text = original;
    };
  });
  await page.getByLabel("Attach brief files", { exact: true }).setInputFiles({
    name: "interview-context.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
  await expect(page.getByText("Saving interview-context.txt…", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Attach files", exact: true })).toBeDisabled();
  await capture("brief-file-saving-1440");
  await page.evaluate(() => {
    window.releaseFixtureRead();
    window.restoreFixtureRead();
  });
  await page
    .getByRole("region", { name: "Source preview: interview-context.txt", exact: true })
    .waitFor();
  const originalSource = (await active(page)).plan.sources[0];
  assert(
    originalSource.content === text && (await storedFile(originalSource.fileKey)) === text,
    "attachment saves the actual text and original file bytes",
  );
  await expect(page.getByRole("link", { name: "Download original", exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download original", exact: true }).click();
  const download = await downloadPromise;
  const downloadPath = await download.path();
  assert(
    fs.readFileSync(downloadPath, "utf8") === text,
    "Download original returns the real attached bytes",
  );
  await capture("brief-context-1440");
  await page.getByRole("button", { name: "Reference", exact: true }).click();
  await page
    .getByRole("combobox", { name: "Search saved research references" })
    .fill("interview-context.txt");
  await page.getByRole("combobox", { name: "Search saved research references" }).press("Enter");
  await expect
    .poll(async () => JSON.stringify((await active(page)).brief.document))
    .toContain(originalSource.id);
  assert(true, "attached context is available to the searchable inline-reference picker");
  await page.reload();
  await editor.waitFor();
  await page
    .getByRole("button", { name: "Preview source interview-context.txt", exact: true })
    .click();
  await expect(page.getByRole("link", { name: "Download original", exact: true })).toBeVisible();
  const restored = await active(page);
  assert(
    restored.brief.document.some((b) =>
      b.children.some((c) => c.bold && c.italic && c.underline),
    ) &&
      restored.brief.referenceIds.includes(reference.id) &&
      (await storedFile(originalSource.fileKey)) === text,
    "reload restores rich formatting, research references and original file bytes",
  );
  const replacementText = "Updated synthetic context with the same source identity.\n";
  const chooserPromise = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace file", exact: true }).click();
  await (
    await chooserPromise
  ).setFiles({
    name: "updated-context.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(replacementText),
  });
  await expect(
    page.getByRole("region", { name: "Source preview: updated-context.txt", exact: true }),
  ).toBeVisible();
  const replacement = (await active(page)).plan.sources[0];
  assert(
    replacement.id === originalSource.id &&
      replacement.fileKey !== originalSource.fileKey &&
      (await storedFile(replacement.fileKey)) === replacementText &&
      (await storedFile(originalSource.fileKey)) === text,
    "replacement preserves the source ID and both revision-specific file versions",
  );
  await page
    .getByRole("button", { name: "Remove source updated-context.txt", exact: true })
    .click();
  const removed = await active(page);
  assert(
    !removed.plan.sources.length &&
      !removed.brief.referenceIds.includes(originalSource.id) &&
      !JSON.stringify(removed.brief.document).includes(originalSource.id),
    "source removal clears linked context and converts its mention to readable text",
  );
  await page.getByRole("button", { name: "Undo change", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Preview source updated-context.txt", exact: true }),
  ).toBeVisible();
  assert(
    (await storedFile((await active(page)).plan.sources[0].fileKey)) === replacementText,
    "Undo restores the attached source with its original bytes",
  );
  await page.getByLabel("Attach brief files", { exact: true }).setInputFiles({
    name: "unsupported.html",
    mimeType: "text/html",
    buffer: Buffer.from("<p>fixture</p>"),
  });
  await expect(page.getByRole("alert").filter({ hasText: "supported document" })).toBeVisible();
  assert(
    (await active(page)).plan.sources.length === 1,
    "unsupported files produce a real error without creating a source",
  );
  await capture("brief-file-error-1440");
  await page.getByRole("button", { name: "Dismiss attachment error" }).click();
  await page.getByLabel("Attach brief files", { exact: true }).setInputFiles({
    name: "oversize.txt",
    mimeType: "text/plain",
    buffer: Buffer.alloc(10_000_001),
  });
  await expect(page.getByRole("alert").filter({ hasText: "smaller than 10 MB" })).toBeVisible();
  assert(
    (await active(page)).plan.sources.length === 1,
    "oversized files are rejected before source creation",
  );
  await page.getByRole("button", { name: "Dismiss attachment error" }).click();
  await page.getByRole("button", { name: "Build research plan", exact: true }).click();
  await page.getByRole("textbox", { name: "Branch title", exact: true }).waitFor();
  const built = await active(page);
  assert(
    built.plan.branches.length === 3 && !!built.plan.builtFrom && built.runs.length === 0,
    "Build research plan creates a real local outline without execution runs",
  );
  assert(
    built.plan.branches[0].questions.some(
      (q) => q.text === "Which needs drive an enterprise evaluation?",
    ) && built.plan.branches[2].notes.includes("Access requirements"),
    "planning consumes the questions and hypotheses written in the brief",
  );
  await brief(item.id);
  await expect(page.getByText("Outline matches this brief", { exact: true })).toBeVisible();
  await editor.locator("p").first().click();
  await editor.press("End");
  await page.keyboard.insertText(" Include regional differences.");
  await expect(page.getByText("Brief or protocol changed", { exact: true })).toBeVisible();
  assert(true, "editing the brief marks the existing outline as stale");
  await page.getByRole("button", { name: "Build research plan", exact: true }).click();
  await page.getByRole("button", { name: "Keep current plan", exact: true }).click();
  assert(
    (await active(page)).plan.branches[0].id === built.plan.branches[0].id,
    "canceling rebuild preserves the current branch plan",
  );
  await page.getByRole("button", { name: "Build research plan", exact: true }).click();
  await page.getByRole("button", { name: "Replace outline and build", exact: true }).click();
  await page.getByRole("textbox", { name: "Branch title", exact: true }).waitFor();
  const rebuilt = await active(page);
  assert(
    rebuilt.plan.branches[0].id !== built.plan.branches[0].id &&
      rebuilt.history.some((h) => h.snapshot.plan.branches[0]?.id === built.plan.branches[0].id),
    "explicit rebuild creates current branches and retains the prior plan revision",
  );
  await brief(item.id);
  await expect(page.getByText("Outline matches this brief", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo change", exact: true }).click();
  await expect(page.getByText("Brief or protocol changed", { exact: true })).toBeVisible();
  assert(
    (await active(page)).plan.branches[0].id === built.plan.branches[0].id,
    "Undo restores the prior outline and its truthful freshness",
  );
  await page
    .getByRole("button", { name: "Preview source updated-context.txt", exact: true })
    .click();
  await expect(page.getByRole("link", { name: "Download original", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close source preview", exact: true }).click();
  for (const [width, height] of [
    [1600, 900],
    [1440, 900],
    [1280, 800],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await capture(`brief-sections-${width}`);
    const geometry = await editor.evaluate((element) => ({
      overflow: document.documentElement.scrollWidth > innerWidth + 1,
      nested:
        /auto|scroll/.test(getComputedStyle(element).overflowY) &&
        element.scrollHeight > element.clientHeight + 1,
    }));
    assert(
      !geometry.overflow && !geometry.nested,
      `${width}×${height}: full brief has no horizontal overflow or nested editor scrollbar`,
    );
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert(
    await page
      .locator(".rb-text-button")
      .first()
      .evaluate((e) =>
        getComputedStyle(e)
          .transitionDuration.split(",")
          .every((t) => parseFloat(t) === 0),
      ),
    "reduced motion removes brief control transitions",
  );
  await page
    .getByRole("button", { name: "Open referenced research Buyer interviews", exact: true })
    .first()
    .click();
  await expect(page.getByRole("textbox", { name: "Investigation title" })).toHaveValue(
    "Buyer interviews",
  );
  assert(
    new URL(page.url()).searchParams.get("id") === reference.id,
    "a referenced-research chip opens the actual saved investigation",
  );
  assert(errors.length === 0, "no browser runtime errors during the complete brief workflow");
} catch (error) {
  console.error(error);
  errors.push(error.message);
  fs.writeFileSync(
    `${out}/brief-check-diagnostic.json`,
    JSON.stringify(
      { workspace: await read(page), visible: await page.locator("body").innerText() },
      null,
      2,
    ),
  );
  await capture("brief-check-failure").catch(() => {});
  process.exitCode = 1;
} finally {
  fs.writeFileSync(
    `${out}/brief-browser-checks.json`,
    JSON.stringify({ passed: !process.exitCode, base, checks, screenshots, errors }, null, 2),
  );
  console.log(
    JSON.stringify({
      passed: !process.exitCode,
      checks: checks.length,
      screenshots: screenshots.length,
      errors,
    }),
  );
  await browser.close();
}
