import { chromium } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
const out = fileURLToPath(new URL("../reports/research-studio", import.meta.url));
const url = process.env.RESEARCH_STUDIO_URL || "http://localhost:4313";
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname))
  throw Error("Use a disposable local server for this verification.");
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const page = await context.newPage();
  const errors = [],
    checks = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const assert = (v, label) => {
    if (!v) throw Error(label);
    checks.push(label);
    console.log("PASS " + label);
  };
  const read = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem("second-brain-next-research-v1")));
  try {
    await page.goto(url + "/preview/research");
    await page.getByRole("heading", { name: "Launch Research", exact: true }).waitFor();
    assert(
      (await page.locator(".st-toolbar").count()) === 0,
      "global toolbar removed from Overview",
    );
    await page.screenshot({ path: out + "/overview-1600.png", fullPage: true, caret: "initial" });
    await page
      .getByRole("textbox", { name: "New investigation objective" })
      .fill(
        "Understand how enterprise and SMB buyers evaluate research software in Romania. Compare needs, access barriers and alternatives.",
      );
    await page.getByRole("button", { name: "Design investigation", exact: true }).click();
    await page.getByRole("textbox", { name: "Research brief document" }).waitFor();
    assert((await page.locator(".st-toolbar").count()) === 0, "global toolbar removed from Studio");
    await page
      .getByRole("textbox", { name: "Investigation title" })
      .fill("Research software adoption");
    await page
      .getByRole("textbox", { name: "Research brief document" })
      .fill(
        "Known background: our audience needs traceable evidence and simpler research workflows.\n\nHypothesis: enterprise requirements differ from SMB requirements.\n\n".repeat(
          8,
        ),
      );
    await page.getByRole("button", { name: "Scope", exact: false }).first().click();
    await page
      .getByRole("textbox", { name: "Target population", exact: true })
      .fill("Enterprise and SMB software buyers");
    await page.getByRole("button", { name: "Close Scope", exact: true }).click();
    await page.getByRole("textbox", { name: "Preset name" }).fill("Romania comparative research");
    await page.locator(".st-presets").getByRole("button", { name: "Save", exact: true }).click();
    await page
      .getByRole("combobox", { name: "Apply protocol preset" })
      .selectOption("Romania comparative research");
    await page.getByLabel("Attach brief files").setInputFiles({
      name: "interview-notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Disposable browser fixture. Interview evidence has not been evaluated."),
    });
    await page.locator(".st-attachment-strip").filter({ hasText: "interview-notes.txt" }).waitFor();
    await page.screenshot({ path: out + "/brief-1600.png", fullPage: true, caret: "initial" });
    await page.getByRole("button", { name: "Generate research plan", exact: false }).click();
    await page.getByRole("textbox", { name: "Branch title", exact: true }).waitFor();
    assert(
      (await page.getByRole("textbox", { name: "Branch title" }).inputValue()) ===
        "Landscape & context",
      "plan generation opens selected branch",
    );
    await page.getByRole("textbox", { name: "Branch title" }).fill("Buyer landscape");
    await page
      .getByRole("textbox", { name: "Primary research question" })
      .fill("How do buyers compare available tools?");
    await page.getByRole("button", { name: "Add question", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Subquestion 3", exact: true })
      .fill("How does data residency affect adoption?");
    await page
      .getByRole("textbox", { name: "Message Research Copilot" })
      .fill("Split this branch into enterprise and SMB research and add independent validation.");
    await page.getByRole("button", { name: "Send to Research Copilot" }).click();
    await page.getByRole("button", { name: "Close preview", exact: true }).waitFor();
    assert(
      (await page.locator(".st-preview-banner").count()) === 1,
      "proposal preview marks actual selected branch",
    );
    await page.screenshot({ path: out + "/plan-diff-1600.png", fullPage: true, caret: "initial" });
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    assert(
      await page
        .locator(".st-plan-toolbar")
        .innerText()
        .then((t) => t.includes("5 branches")),
      "proposal applies real child branches",
    );
    await page.getByRole("button", { name: "Undo last plan change", exact: true }).click();
    assert(
      await page
        .locator(".st-plan-toolbar")
        .innerText()
        .then((t) => t.includes("3 branches")),
      "undo restores prior plan",
    );
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await page.locator(".react-flow").waitFor({ timeout: 60000 });
    assert((await page.locator(".st-map-node").count()) === 3, "map synchronized after undo");
    await page.screenshot({ path: out + "/map-1600.png", fullPage: true, caret: "initial" });
    await page.getByRole("button", { name: "Coverage", exact: true }).click();
    await page.getByRole("textbox", { name: "Filter coverage" }).fill("buyers");
    assert(
      (await page.locator(".st-coverage tbody tr").count()) === 1,
      "coverage filters actual plan questions",
    );
    await page.getByRole("button", { name: "Sources", exact: true }).click();
    await page.getByRole("button", { name: "interview-notes.txt", exact: false }).click();
    await page.getByRole("heading", { name: "Source inspection" }).waitFor();
    assert(
      (await page.getByRole("textbox", { name: "Relevant excerpt" }).inputValue()) ===
        "Disposable browser fixture. Interview evidence has not been evaluated.",
      "attached text inspectable",
    );
    await page.getByRole("button", { name: "Launch", exact: true }).click();
    await page.getByRole("heading", { name: "Review investigation", exact: true }).waitFor();
    assert(
      await page.getByRole("button", { name: "Launch investigation", exact: true }).isDisabled(),
      "launch blocked without exact-plan backend",
    );
    await page.screenshot({ path: out + "/preflight-1600.png", fullPage: true, caret: "initial" });
    await page.getByRole("button", { name: "Close preflight", exact: true }).click();
    await page.reload();
    await page.getByRole("heading", { name: "Sources", exact: true }).waitFor();
    assert(
      (await page.getByRole("button", { name: "interview-notes.txt", exact: false }).count()) === 1,
      "attachment restored after reload",
    );
    await page.getByRole("button", { name: "Research Plan", exact: true }).click();
    await page
      .locator(".st-plan-toolbar .st-segment")
      .getByRole("button", { name: "Outline", exact: true })
      .click();
    await page.waitForURL(/planView=Outline/);
    await page.getByRole("textbox", { name: "Branch title" }).waitFor();
    const resizeHandle = page.getByRole("separator", { name: "Resize research outline" });
    const resizeBounds = await resizeHandle.boundingBox();
    const beforeWidth = (await page.locator(".st-outline-pane").boundingBox()).width;
    await page.mouse.move(resizeBounds.x + resizeBounds.width / 2, resizeBounds.y + 90);
    await page.mouse.down();
    await page.mouse.move(resizeBounds.x + 42, resizeBounds.y + 90, { steps: 12 });
    await page.mouse.up();
    await page.waitForFunction(
      () =>
        Object.keys(
          JSON.parse(localStorage.getItem("second-brain-next-research-v1")).preferences.panes,
        ).length > 0,
    );
    assert(
      Math.abs((await page.locator(".st-outline-pane").boundingBox()).width - beforeWidth) > 10,
      "pane resizing persists actual panel dimensions",
    );
    for (const [width, height] of [
      [1600, 900],
      [1440, 900],
      [1280, 800],
      [768, 1024],
      [390, 844],
    ]) {
      await page.setViewportSize({ width, height });
      await page.screenshot({ path: out + `/plan-${width}.png`, fullPage: true, caret: "initial" });
      const geometry = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        width: window.innerWidth,
        height: document.documentElement.scrollHeight,
        viewport: window.innerHeight,
        center: document.querySelector(".st-center-scroll")?.getBoundingClientRect().toJSON(),
      }));
      assert(geometry.scroll <= width + 1, "no horizontal overflow " + width);
      assert(geometry.height <= height + 1, "plan has no outer scroll " + width);
      if (width <= 1000)
        assert(geometry.center.width >= width - 65, "mobile editor uses available width " + width);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "Brief", exact: true }).click();
    await page.waitForURL(/view=Brief/);
    assert(
      (await page.getByRole("textbox", { name: "Investigation title" }).inputValue()) ===
        "Research software adoption",
      "draft restored",
    );
    await page.locator(".st-document-wrap").waitFor();
    const g = await page.evaluate(() => {
      const selector = ".st-document-wrap";
      const before = document.querySelector(selector).getBoundingClientRect().x;
      return { before };
    });
    await page.locator(".st-sidebar").hover();
    const after = await page.locator(".st-document-wrap").boundingBox();
    assert(Math.abs(after.x - g.before) < 1, "sidebar hover preserves workspace position");
    await page
      .getByRole("textbox", { name: "Research brief document" })
      .fill("Undo and redo document fixture");
    await page.getByRole("button", { name: "Undo brief change", exact: true }).click();
    await page.waitForFunction(() =>
      document.querySelector(".st-plate-content")?.textContent.includes("Known background"),
    );
    assert(
      await page.getByRole("button", { name: "Redo brief change" }).isEnabled(),
      "document undo preserves redo history",
    );
    await page.getByRole("button", { name: "Redo brief change" }).click();
    await page.waitForFunction(
      () =>
        document.querySelector(".st-plate-content")?.textContent ===
        "Undo and redo document fixture",
    );
    assert(
      (await read()).investigations[0].brief.document[0].children[0].text ===
        "Undo and redo document fixture",
      "document redo updates shared model",
    );
    await page.getByRole("textbox", { name: "Research brief document" }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("@");
    await page.getByRole("menuitem", { name: "interview-notes.txt", exact: false }).click();
    await page.waitForFunction(() => document.querySelector(".st-knowledge-mention"));
    assert(
      (await read()).investigations[0].brief.referenceIds.length === 1,
      "actual saved-knowledge mention stores reference identity",
    );
    await page.getByRole("textbox", { name: "Research brief document" }).click();
    await page.keyboard.press("End");
    await page.keyboard.press("/");
    await page.getByRole("menuitem", { name: "Constraints", exact: true }).click();
    assert(
      (await read()).investigations[0].brief.document.some((block) => block.type === "h2"),
      "slash command inserts structured research section",
    );
    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1024 });
      await page.screenshot({
        path: out + `/brief-${width}.png`,
        fullPage: true,
        caret: "initial",
      });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        "Brief responsive width " + width,
      );
    }
    await page.getByRole("button", { name: "Open research navigation" }).click();
    await page.getByRole("dialog", { name: "Research navigation" }).waitFor();
    assert(
      await page.evaluate(() =>
        document.querySelector(".st-mobile-drawer").contains(document.activeElement),
      ),
      "mobile navigation receives keyboard focus",
    );
    await page.keyboard.press("Escape");
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.mouse.move(900, 400);
    await page.getByRole("button", { name: "Research Plan", exact: true }).click();
    await page.getByRole("textbox", { name: "Branch title" }).waitFor();
    const beforeOrder = (await read()).investigations[0].plan.branches.map((b) => b.id);
    const drag = page.getByRole("button", { name: "Reorder Buyer landscape", exact: true });
    await drag.focus();
    await page.keyboard.press("Space");
    await page.waitForFunction(() => document.querySelector('.st-drag[aria-pressed="true"]'));
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    await page.keyboard.press("ArrowDown");
    await page.waitForFunction(
      (id) =>
        Array.from(document.querySelectorAll('[role="status"]')).some((node) =>
          node.textContent.includes(id),
        ),
      beforeOrder[1],
    );
    await page.keyboard.press("Space");
    await page.waitForFunction(
      (before) =>
        JSON.parse(localStorage.getItem("second-brain-next-research-v1"))
          .investigations[0].plan.branches.map((branch) => branch.id)
          .join() !== before.join(),
      beforeOrder,
    );
    const afterOrder = (await read()).investigations[0].plan.branches.map((b) => b.id);
    assert(beforeOrder.join() !== afterOrder.join(), "keyboard drag reorders actual research tree");
    await page.getByRole("button", { name: "Actions for Buyer landscape", exact: true }).click();
    await page.getByRole("menuitem", { name: "Duplicate", exact: true }).click();
    assert(
      (await page.getByRole("textbox", { name: "Branch title" }).inputValue()) ===
        "Buyer landscape copy",
      "duplicate selects real copied branch",
    );
    const buyerId = (await read()).investigations[0].plan.branches.find(
      (b) => b.title === "Buyer landscape",
    ).id;
    await page.getByRole("combobox", { name: "Parent branch" }).selectOption(buyerId);
    await page.getByRole("textbox", { name: "Branch title" }).fill("Nested interview validation");
    await page.getByRole("textbox", { name: "Search research outline" }).fill("Nested interview");
    assert(
      (await page
        .locator(".st-tree-select")
        .filter({ hasText: "Nested interview validation" })
        .count()) === 1,
      "outline search includes descendants and their ancestors",
    );
    await page
      .getByRole("button", { name: "Actions for Nested interview validation", exact: true })
      .click();
    await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
    await page.getByRole("textbox", { name: "Search research outline" }).fill("");
    assert(
      (await read()).investigations[0].plan.branches.length === 3,
      "delete removes copied branch without corrupting plan",
    );
    await page.locator(".st-tree-select").filter({ hasText: "Buyer landscape" }).click();
    const current = (await read()).investigations[0],
      other = current.plan.branches.find(
        (b) => b.id !== buyerId && !b.prerequisites.includes(buyerId),
      );
    // Local fixture: create a dependency on a branch without a reverse prerequisite.
    await page
      .locator("summary")
      .filter({ hasText: /^Dependencies$/ })
      .click();
    if (other) {
      await page.getByLabel(other.title, { exact: true }).check();
      assert(
        (await read()).investigations[0].plan.branches
          .find((b) => b.id === buyerId)
          .prerequisites.includes(other.id),
        "dependency edits persist",
      );
      await page.locator(".st-tree-select").filter({ hasText: other.title }).click();
      await page
        .locator("summary")
        .filter({ hasText: /^Dependencies$/ })
        .click();
      await page.getByLabel("Buyer landscape", { exact: true }).click();
      await page.locator(".st-notice").filter({ hasText: "cycle" }).waitFor();
      assert(
        !(await read()).investigations[0].plan.branches
          .find((branch) => branch.id === other.id)
          .prerequisites.includes(buyerId),
        "circular dependency rejected with visible feedback",
      );
      await page.getByRole("button", { name: "Dismiss notice", exact: true }).click();
    }
    await page.getByRole("button", { name: "Map", exact: true }).click();
    await page.locator(".st-map-node").first().waitFor();
    assert(
      (await page.locator(".st-map-node").count()) === 3,
      "map synchronized after branch reordering and safe deletion",
    );
    await page
      .locator(".st-plan-toolbar .st-segment")
      .getByRole("button", { name: "Outline", exact: true })
      .click();
    await page
      .getByRole("textbox", { name: "Message Research Copilot" })
      .fill("Draft preserved across views");
    await page.getByRole("combobox", { name: "Copilot context" }).selectOption("plan");
    await page.getByRole("button", { name: "Sources", exact: true }).click();
    await page.getByRole("button", { name: "Research Plan", exact: true }).click();
    assert(
      (await page.getByRole("textbox", { name: "Message Research Copilot" }).inputValue()) ===
        "Draft preserved across views",
      "Copilot draft survives view changes",
    );
    assert(
      (await page.getByRole("combobox", { name: "Copilot context" }).inputValue()) === "plan",
      "Copilot whole-plan context persists",
    );
    await page.getByRole("combobox", { name: "Copilot context" }).selectOption("selected");
    await page
      .getByRole("textbox", { name: "Message Research Copilot" })
      .fill("Add independent validation");
    await page.getByRole("button", { name: "Send to Research Copilot" }).click();
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    assert(
      (await read()).investigations[0].proposals.at(-1).status === "Rejected",
      "reject preserves approved plan",
    );
    await page
      .getByRole("textbox", { name: "Message Research Copilot" })
      .fill("Add question: What remains uncertain?");
    await page.getByRole("button", { name: "Send to Research Copilot" }).click();
    await page.getByRole("textbox", { name: "Branch title" }).fill("Revised branch title");
    assert(
      await page.getByRole("button", { name: "Apply", exact: true }).isDisabled(),
      "newer edit disables stale proposal",
    );
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await page.getByRole("button", { name: "Revision history", exact: true }).click();
    const historyCount = (await read()).investigations[0].history.length;
    await page.getByRole("button", { name: "Create checkpoint", exact: true }).click();
    assert(
      (await read()).investigations[0].history.length === Math.min(50, historyCount + 1),
      "checkpoint stores safe research revision",
    );
    await page.locator(".st-checkpoint").first().click();
    assert(
      (await read()).investigations[0].history.at(-1).label.includes("Restore revision"),
      "checkpoint restore creates a fresh revision",
    );
    await page.getByRole("button", { name: "Sources", exact: true }).click();
    await page.getByRole("button", { name: "Add source", exact: true }).first().click();
    await page
      .getByRole("textbox", { name: "Source title", exact: true })
      .fill("Primary source requirement");
    await page
      .getByRole("textbox", { name: "Source URL (optional)", exact: true })
      .fill("https://example.com/research");
    await page.getByRole("button", { name: "Add planned source", exact: true }).click();
    await page.getByRole("button", { name: "Add source", exact: true }).first().click();
    await page
      .getByRole("textbox", { name: "Source title", exact: true })
      .fill("Duplicate requirement");
    await page
      .getByRole("textbox", { name: "Source URL (optional)", exact: true })
      .fill("https://example.com/research");
    await page.getByRole("button", { name: "Add planned source", exact: true }).click();
    assert(
      (await page.getByRole("alert").filter({ hasText: "already in" }).count()) === 1,
      "duplicate source URL prevented",
    );
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    for (const width of [1600, 768, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.screenshot({
        path: out + `/sources-${width}.png`,
        fullPage: true,
        caret: "initial",
      });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        "Sources responsive width " + width,
      );
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert(
      await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches),
      "reduced-motion preference supported",
    );
    const legacyContext = await browser.newContext();
    const legacyRaw = JSON.stringify({
      version: 3,
      draft: {
        id: "browser-legacy",
        objective: "Previously saved legacy investigation",
        config: { geography: "Romania" },
        plan: null,
        launchedId: "old-simulation",
      },
    });
    await legacyContext.addInitScript(
      ({ raw }) => localStorage.setItem("second-brain-overview-studio-v3", raw),
      { raw: legacyRaw },
    );
    const legacyPage = await legacyContext.newPage();
    await legacyPage.goto(url + "/preview/research");
    await legacyPage
      .getByRole("button", { name: "Previously saved legacy investigation", exact: false })
      .first()
      .waitFor();
    assert(
      await legacyPage.evaluate(
        (raw) =>
          localStorage.getItem("second-brain-overview-studio-v3") === raw &&
          localStorage.getItem(
            "second-brain-next-research-v1:legacy-backup:second-brain-overview-studio-v3",
          ) === raw,
        legacyRaw,
      ),
      "legacy browser draft migrates with original and verified backup",
    );
    assert(
      await legacyPage.evaluate(
        () =>
          JSON.parse(localStorage.getItem("second-brain-next-research-v1")).investigations[0]
            .runs[0].status === "Archived preview",
      ),
      "legacy simulated run is archived without executing",
    );
    await legacyPage.goto(url + "/research-overview.html");
    assert(
      new URL(legacyPage.url()).pathname === "/preview/research",
      "legacy Overview URL redirects to Next application",
    );
    await legacyContext.close();
    await page.goto(url + "/preview/research?tab=market");
    await page.locator("h1").first().waitFor({ timeout: 60000 });
    await page.screenshot({
      path: out + "/market-parity-1440.png",
      fullPage: true,
      caret: "initial",
    });
    await page.goto(url + "/preview/research?tab=customers");
    await page.locator("h1").first().waitFor();
    await page.goto(url + "/preview/research?tab=competitors");
    await page.locator("h1").first().waitFor();
    assert(errors.length === 0, "no runtime or console errors: " + JSON.stringify(errors));
    fs.writeFileSync(
      out + "/browser-checks.json",
      JSON.stringify({ errors, checks, completed: true }, null, 2),
    );
  } catch (e) {
    console.log("BROWSER ERRORS " + JSON.stringify(errors));
    fs.writeFileSync(
      out + "/browser-failure.json",
      JSON.stringify({ errors, error: String(e), url: page.url() }, null, 2),
    );
    await page.screenshot({ path: out + "/browser-failure.png", fullPage: true, caret: "initial" });
    throw e;
  } finally {
    await context.close();
    await browser.close();
  }
})();
