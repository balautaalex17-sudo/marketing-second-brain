import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";

import { chromium } from "@playwright/test";

import {
  PRODUCT_EXTRACTION_V2_REPORT_ROOT,
  runProductBrainExtractionRealisticV2Benchmark,
} from "../evaluation/product-brain-extraction/realistic-v2-benchmark.mjs";

const browser = await chromium.launch({ headless: true });
let renderedPageCount = 0;
let blockedNetworkRequestCount = 0;
let consoleErrorCount = 0;
let pageErrorCount = 0;
let currentScenarioId = null;
const pageErrorScenarioIds = new Set();
const expectedPageErrorScenarioIds = new Set();

try {
  const context = await browser.newContext({
    javaScriptEnabled: true,
    serviceWorkers: "block",
  });
  const page = await context.newPage();
  await page.route("**/*", async (route) => {
    blockedNetworkRequestCount += 1;
    await route.abort("blockedbyclient");
  });
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrorCount += 1;
  });
  page.on("pageerror", () => {
    pageErrorCount += 1;
    if (currentScenarioId) pageErrorScenarioIds.add(currentScenarioId);
  });

  const browserVersion = browser.version();
  const result = await runProductBrainExtractionRealisticV2Benchmark({
    writeReports: false,
    browserRuntimeEvidence: {
      status: "EXECUTED_CONTROLLED_CHROMIUM_DOM",
      engine: "chromium",
      engine_version: browserVersion,
      external_network_allowed: false,
    },
    renderPageHtml: async ({ scenario, html }) => {
      currentScenarioId = scenario.id;
      if (scenario.page_structure === "javascript_only_shell") {
        expectedPageErrorScenarioIds.add(scenario.id);
      }
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      renderedPageCount += 1;
      return page.evaluate(() => {
        const sourceNodes = [...document.documentElement.querySelectorAll("*")];
        const clone = document.documentElement.cloneNode(true);
        const cloneNodes = [...clone.querySelectorAll("*")];
        for (const [index, node] of sourceNodes.entries()) {
          const style = window.getComputedStyle(node);
          const tag = node.tagName.toLowerCase();
          if (
            document.body?.contains(node) &&
            !["script", "style", "template", "noscript"].includes(tag) &&
            (node.hidden ||
              node.getAttribute("aria-hidden")?.toLowerCase() === "true" ||
              style.display === "none" ||
              style.visibility === "hidden")
          ) {
            cloneNodes[index]?.setAttribute("hidden", "");
            cloneNodes[index]?.setAttribute("aria-hidden", "true");
          }
        }
        return `<!doctype html>\n${clone.outerHTML}`;
      });
    },
  });

  if (result.failures.length > 0) {
    console.error(
      JSON.stringify({
        browser_benchmark_failure_count: result.failures.length,
        failures: result.failures,
      }),
    );
  }
  assert.equal(renderedPageCount, result.report.metrics.counts.labeled_pages);
  assert.equal(result.failures.length, 0);
  assert.equal(result.report.authority_boundary.authoritative_writes, 0);
  assert.equal(result.report.authority_boundary.facts_promoted, 0);
  assert.equal(result.report.authority_boundary.actions_authorized, false);
  const observedPageErrorScenarioIds = [...pageErrorScenarioIds].sort();
  const expectedPageErrors = [...expectedPageErrorScenarioIds].sort();
  assert.deepEqual(observedPageErrorScenarioIds, expectedPageErrors);
  assert.equal(pageErrorCount, expectedPageErrors.length);

  const report = {
    benchmark_id: result.report.benchmark_id,
    benchmark_version: result.report.benchmark_version,
    status: "EXECUTED_CONTROLLED_CHROMIUM_DOM_EXPECTED_FIXTURE_ERRORS_ONLY",
    browser: { engine: "chromium", version: browserVersion, headless: true },
    rendered_page_count: renderedPageCount,
    blocked_network_request_count: blockedNetworkRequestCount,
    console_error_count: consoleErrorCount,
    page_error_count: pageErrorCount,
    page_error_scenario_ids: observedPageErrorScenarioIds,
    expected_page_error_count: expectedPageErrors.length,
    expected_page_error_scenario_ids: expectedPageErrors,
    unexpected_page_error_count: 0,
    metrics: result.report.metrics,
    failure_count: result.failures.length,
    authority_boundary: result.report.authority_boundary,
    evidence_boundary: {
      fixture_labels: "TEMPLATE_DERIVED_NOT_INDEPENDENT",
      fixture_pages: "SYNTHETIC_CONTROLLED",
      customer_pages: "NOT_EXECUTED",
      open_web: "NOT_EXECUTED",
      production: "NOT_DEPLOYED_OR_EXECUTED",
      external_network_allowed: false,
      raw_html_written_to_report: false,
    },
  };
  await writeFile(
    path.join(PRODUCT_EXTRACTION_V2_REPORT_ROOT, "browser-runtime-report.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );
  console.log(JSON.stringify(report));
  await context.close();
} finally {
  await browser.close();
}
