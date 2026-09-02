import assert from "node:assert/strict";
import test from "node:test";

import { runProductBrainRealisticBenchmark } from "../../../evaluation/product-brain-extraction/realistic-benchmark.mjs";

test("realistic Product extraction checks browser-shaped and lifecycle boundaries", async () => {
  const first = await runProductBrainRealisticBenchmark();
  const second = await runProductBrainRealisticBenchmark();

  assert.deepEqual(second, first);
  assert.equal(first.status, "EXECUTED_ALL_CONTROLLED_CHECKS_PASSED");
  assert.equal(first.passed, first.total);
  assert.ok(first.total >= 8);
  assert.ok(first.checks.every((entry) => entry.passed));
  assert.equal(first.authority_boundary.authoritative_writes, 0);
  assert.equal(first.authority_boundary.facts_promoted, 0);
  assert.equal(first.authority_boundary.actions_authorized, false);
  assert.equal(
    first.authenticated_browser_runtime_status,
    "NOT_EXECUTED_NO_APPROVED_BROWSER_SESSION",
  );
  assert.equal(first.live_customer_page_status, "NOT_EXECUTED_NO_APPROVED_CUSTOMER_PAGES");
  assert.doesNotMatch(JSON.stringify(first), /<html|<main|<script/i);
});
