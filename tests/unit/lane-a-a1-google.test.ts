import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const execFile = promisify(execFileCallback);
const projectRoot = process.cwd();
const builderPath = path.join(
  projectRoot,
  "lib",
  "marketing-core",
  "lane-a",
  "build-a1-google.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a1-google.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a1");
const temporaryDirectories: string[] = [];
const expectedCoverageContract = {
  version: "A1_GOOGLE_COVERAGE_V3",
  count: 164,
  sha256: "a2f111af3ae7a5ccbe39262688ea7ed3c2bd8b814fa36cf1629c4d83b77fd18f",
};

async function coverageContractSnapshot() {
  const contractPath = path.join(
    projectRoot,
    "lib",
    "marketing-core",
    "lane-a",
    "a1-google-coverage-contract.mjs",
  );
  const script = `
    import {
      A1_GOOGLE_COVERAGE_CONTRACT_COUNT as count,
      A1_GOOGLE_COVERAGE_CONTRACT_SHA256 as sha256,
      A1_GOOGLE_COVERAGE_CONTRACT_VERSION as version,
    } from ${JSON.stringify(pathToFileURL(contractPath).href)};
    console.log(JSON.stringify({ version, count, sha256 }));
  `;
  const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
  return JSON.parse(stdout) as { version: string; count: number; sha256: string };
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function csv(rows: Record<string, unknown>[]) {
  const headers = [...new Set(rows.flatMap((record) => Object.keys(record)))];
  const quote = (value: unknown) => {
    const text =
      value === null || value === undefined
        ? ""
        : typeof value === "string"
          ? value
          : JSON.stringify(value);
    return `"${text.replaceAll('"', '""')}"`;
  };
  return `${headers.join(",")}\n${rows
    .map((record) => headers.map((header) => quote(record[header])).join(","))
    .join("\n")}\n`;
}

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a1-"));
  temporaryDirectories.push(directory);
  await cp(bundlePath, directory, { recursive: true });
  return directory;
}

async function validationFailure(directory: string) {
  try {
    await execFile(process.execPath, [validatorPath, directory]);
    return "";
  } catch (error) {
    const result = error as { stderr?: string; stdout?: string; message: string };
    return `${result.stdout ?? ""}${result.stderr ?? ""}${result.message}`;
  }
}

async function updateJsonl(
  directory: string,
  fileName: string,
  change: (record: Record<string, unknown>) => Record<string, unknown>,
) {
  const filePath = path.join(directory, fileName);
  const rows = (await readFile(filePath, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .map(change);
  await writeFile(filePath, `${rows.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
}

async function rehashManifest(directory: string) {
  const manifestPath = path.join(directory, "subpack_manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    canonical_artifacts: { file: string; records: number; sha256: string }[];
    content_hash: string;
    counts: Record<string, number>;
  };
  for (const artifact of manifest.canonical_artifacts) {
    const content = await readFile(path.join(directory, artifact.file), "utf8");
    const rows = content
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    await writeFile(
      path.join(directory, artifact.file.replace(/\.jsonl$/, ".csv")),
      csv(rows),
      "utf8",
    );
    artifact.records = rows.length;
    artifact.sha256 = sha256(content);
    manifest.counts[artifact.file.replace(/\.jsonl$/, "")] = rows.length;
  }
  manifest.content_hash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function bundleSnapshot() {
  const files = [
    "subpack_manifest.json",
    "search_queries.jsonl",
    "sources.jsonl",
    "cross_pack_references.jsonl",
    "platform_metric_mappings.jsonl",
    "coverage_matrix.jsonl",
    "lifecycle_records.jsonl",
    "claims.jsonl",
    "evidence.jsonl",
    "qualifications.jsonl",
    "challenge_records.jsonl",
    "held_out_scenarios.jsonl",
    "retrieval_tests.jsonl",
  ];
  return Object.fromEntries(
    await Promise.all(
      files.map(async (fileName) => [
        fileName,
        sha256(await readFile(path.join(bundlePath, fileName), "utf8")),
      ]),
    ),
  );
}

beforeAll(async () => {
  await execFile(process.execPath, [builderPath]);
});

afterAll(async () => {
  await Promise.all(
    temporaryDirectories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("Lane A A1 Google ecosystem", () => {
  it("pins the independent atomic coverage contract", async () => {
    expect(await coverageContractSnapshot()).toEqual(expectedCoverageContract);
  });

  it("rejects manifest coverage-contract drift after rehashing canonical artifacts", async () => {
    const directory = await fixtureDirectory();
    await rehashManifest(directory);
    const manifestPath = path.join(directory, "subpack_manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      coverage_contract: { sha256: string };
    };
    manifest.coverage_contract.sha256 = "UNREVIEWED_CONTRACT_CHANGE";
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    expect(await validationFailure(directory)).toContain(
      "A1 manifest must retain the pinned coverage contract version/count/hash.",
    );
  });

  it("validates the generated deterministic Google sub-pack", async () => {
    expect(await validationFailure(bundlePath)).toBe("");
  });

  it("rebuilds every canonical artifact and the manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied build directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a1-guard-"));
    temporaryDirectories.push(directory);
    const sentinelPath = path.join(directory, "must-survive.txt");
    await writeFile(sentinelPath, "preserve this unrelated directory", "utf8");
    const script = `
      import { buildA1Google } from ${JSON.stringify(pathToFileURL(builderPath).href)};
      try {
        await buildA1Google({ directory: ${JSON.stringify(directory)} });
        console.log("UNEXPECTED_BUILD_SUCCESS");
      } catch (error) {
        console.log(error instanceof Error ? error.message : String(error));
      }
    `;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A1 output");
    expect(await readFile(sentinelPath, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects a non-reference-only source right after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-001"
        ? {
            ...record,
            permissions: {
              ...(record.permissions as Record<string, boolean>),
              create_embeddings: true,
            },
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-SRC-001 has non-reference-only permission create_embeddings.",
    );
  });

  it("rejects an absent evidence locator", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A1-EVD-001" ? { ...record, exact_locator: "" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A1-EVD-001 lacks an exact locator.");
  });

  it("rejects a claim that substitutes limitations for required conditions or exceptions", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A1-CLM-001" ? { ...record, conditions: [], exceptions: [] } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A1-CLM-001 lacks required conditions.");
    expect(failure).toContain("MC-A1-CLM-001 lacks required exceptions.");
  });

  it("rejects an unknown API access status after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-005"
        ? { ...record, access_authentication_status: "UNKNOWN" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-SRC-005 lacks an access/authentication status.",
    );
  });

  it("rejects a wrong visible update-date snapshot after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-008"
        ? { ...record, published_or_updated_at: "2026-08-04" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-SRC-008 must retain its established official update-date snapshot 2026-08-03.",
    );
  });

  it("rejects a broken cross-pack source version after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "cross_pack_references.jsonl", (record) =>
      record.reference_id === "MC-A1-XPK-003"
        ? { ...record, referenced_version_id: "MC-A0-SRC-009:CHANGED" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-XPK-003 references a missing or changed A0 source version.",
    );
  });

  it("rejects a false platform-metric merge after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A1-MAP-001" ? { ...record, non_equivalent_to: [] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A1 must preserve Google Ads/Search Console click non-equivalence and landing-page boundary.",
    );
  });

  it("rejects mapping generic Google Ads reported conversions to purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A1-MAP-002"
        ? { ...record, canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A1 must not merge generic Google Ads reported conversions into purchase.",
    );
  });

  it("rejects mapping a generic GA4 key event to qualified lead", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A1-MAP-004"
        ? { ...record, canonical_event_id: "MC-A0-EVT-QUALIFIED_LEAD" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A1 must not merge a generic GA4 key event into qualified lead.",
    );
  });

  it("rejects mapping GA4 attribution credit to a purchase event", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A1-MAP-008"
        ? { ...record, canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A1 must map GA4 attribution credit only to A0 analytics attribution, not purchase.",
    );
  });

  it.each([
    ["MC-A1-MAP-001", "MC-A1-CLM-002"],
    ["MC-A1-MAP-002", "MC-A1-CLM-003"],
    ["MC-A1-MAP-003", "MC-A1-CLM-015"],
    ["MC-A1-MAP-004", "MC-A1-CLM-014"],
    ["MC-A1-MAP-005", "MC-A1-CLM-034"],
    ["MC-A1-MAP-006", "MC-A1-CLM-029"],
    ["MC-A1-MAP-007", "MC-A1-CLM-005"],
    ["MC-A1-MAP-008", "MC-A1-CLM-014"],
  ])("rejects a semantic metric-claim swap for %s", async (mappingId, unrelatedClaimId) => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === mappingId ? { ...record, related_claim_id: unrelatedClaimId } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      `${mappingId} must retain its exact reviewed metric definition claim, source, evidence locator, non-equivalence boundary, and mapping rule.`,
    );
  });

  it("rejects a metric-mapping evidence locator that no longer matches its reviewed metric source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A1-EVD-199"
        ? { ...record, exact_locator: "Fields: unrelated metric." }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-MAP-001 must retain its exact reviewed metric definition claim, source, evidence locator, non-equivalence boundary, and mapping rule.",
    );
  });

  it("rejects mutable Help Center title drift after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-014"
        ? { ...record, title: "Mark an event as a key event" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-SRC-014 has a URL/title snapshot mismatch or an unqualified mutable Help Center title.",
    );
  });

  it("rejects a stale mutable Help Center URL after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-014"
        ? { ...record, canonical_url: "https://support.google.com/analytics/answer/12800258?hl=en" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-SRC-014 has a URL/title snapshot mismatch or an unqualified mutable Help Center URL.",
    );
  });

  it("rejects the stale content-suitability Help Center URL after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-035"
        ? { ...record, canonical_url: "https://support.google.com/google-ads/answer/9729385?hl=en" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-SRC-035 has a URL/title snapshot mismatch or an unqualified mutable Help Center URL.",
    );
  });

  it("rejects a mandatory A1 topic that is not covered", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "coverage_matrix.jsonl", (record) =>
      record.coverage_topic_id === "MC-A1-COV-ADS_TARGET_IMPRESSION_SHARE"
        ? { ...record, status: "NOT_COMPLETED" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A1 mandatory atomic coverage topic MC-A1-COV-ADS_TARGET_IMPRESSION_SHARE is not COVERED.",
    );
  });

  it("rejects mutation of an atomic coverage claim chain after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "coverage_matrix.jsonl", (record) =>
      record.coverage_topic_id === "MC-A1-COV-ADS_TARGET_IMPRESSION_SHARE"
        ? { ...record, claim_id: "MC-A1-CLM-075" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-COV-ADS_TARGET_IMPRESSION_SHARE must retain its fixed atomic claim/evidence/source taxonomy chain.",
    );
  });

  it("rejects aggregate coverage fields that mask unsupported subtopics", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "coverage_matrix.jsonl", (record) =>
      record.coverage_topic_id === "MC-A1-COV-ADS_TARGET_IMPRESSION_SHARE"
        ? { ...record, claim_ids: ["MC-A1-CLM-075", "MC-A1-CLM-076"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-COV-ADS_TARGET_IMPRESSION_SHARE must not use aggregate coverage fields.",
    );
  });

  it("rejects an undeclared A0 source chain used by an atomic coverage row", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "cross_pack_references.jsonl", (record) =>
      record.reference_id === "MC-A1-XPK-003"
        ? { ...record, referenced_version_id: "MC-A0-SRC-004:UNDECLARED" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-COV-GA4_ATTRIBUTION_CREDIT_BOUNDARY requires a current A1 source or declared A0 cross-pack source/version/locator chain.",
    );
  });

  it("rejects duplicate source-backed claim tuples after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A1-CLM-025"
        ? {
            ...record,
            statement:
              "Google Search documents JavaScript crawling, rendering, indexing, canonical handling, and robots-meta behavior.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-EVD-025 duplicates MC-A1-EVD-023's claim statement/source-version/exact-locator tuple.",
    );
  });

  it("rejects an unsupported approved claim after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A1-CLM-001" ? { ...record, review_status: "APPROVED" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A1-CLM-001 must not be APPROVED.");
  });

  it("rejects removal of the API-version supersession link after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "lifecycle_records.jsonl", (record) =>
      record.lifecycle_id === "MC-A1-LCY-001"
        ? { ...record, superseded_by_lifecycle_id: null }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A1 must retain Google Ads API v24-to-v25 lifecycle and supersession links.",
    );
  });

  it("rejects a source query that no longer constrains official docs after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "search_queries.jsonl", (record) =>
      record.query_id === "MC-A1-QRY-001"
        ? { ...record, source_constraint: "ANY_WEB_SOURCE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-QRY-001 has an unconstrained source query.",
    );
  });

  it("rejects an unknown official query result source after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "search_queries.jsonl", (record) =>
      record.query_id === "MC-A1-QRY-001"
        ? { ...record, result_source_ids: ["MC-A1-SRC-NOT-REAL"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-QRY-001 references an unknown A1 official result source.",
    );
  });

  it("rejects an A0 source version drift in evidence after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A1-EVD-012"
        ? { ...record, source_version_id: "MC-A0-SRC-009:WRONG" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-EVD-012 has an invalid reused A0 source/version/locator reference.",
    );
  });

  it("rejects an incorrect A0 exact locator after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A1-EVD-012"
        ? { ...record, exact_locator: "Heading: unrelated A0 locator." }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-EVD-012 has an invalid reused A0 source/version/locator reference.",
    );
  });

  it("rejects cross-wired claim and evidence links after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A1-EVD-012" ? { ...record, claim_id: "MC-A1-CLM-020" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A1-EVD-012 is not reciprocally declared by MC-A1-CLM-020.");
    expect(failure).toContain(
      "MC-A1-CLM-012 has a cross-wired supporting evidence link MC-A1-EVD-012.",
    );
  });

  it("rejects qualification evidence from a different claim after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "qualifications.jsonl", (record) =>
      record.qualification_id === "MC-A1-QLF-012"
        ? { ...record, supporting_evidence_ids: ["MC-A1-EVD-020"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-QLF-012 has evidence from a different claim.",
    );
  });

  it("rejects a record assigned to another subpack after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "qualifications.jsonl", (record) =>
      record.qualification_id === "MC-A1-QLF-012" ? { ...record, subpack: "A2" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A1-QLF-012 belongs to A2, not A1.");
  });

  it("rejects an A1 evidence chain crossing platform ownership after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A1-SRC-001" ? { ...record, platform: "Google Analytics 4" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-EVD-001 crosses source platform Google Analytics 4 with claim platform Google Ads.",
    );
  });

  it("rejects an A0 evidence chain crossing platform ownership after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A1-CLM-012"
        ? { ...record, platform: "Google cross-pack source" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A1-EVD-012 crosses A0 source platform Google Ads API with claim platform Google cross-pack source.",
    );
  });

  it("keeps experiment types and lift interpretation on their reviewed sources", async () => {
    const rows = (await readFile(path.join(bundlePath, "evidence.jsonl"), "utf8"))
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { claim_id: string; source_id: string });
    expect(rows.find((row) => row.claim_id === "MC-A1-CLM-127")?.source_id).toBe("MC-A1-SRC-003");
    expect(rows.find((row) => row.claim_id === "MC-A1-CLM-133")?.source_id).toBe("MC-A1-SRC-084");
  });

  it("rejects a manifest count mismatch after canonical rehashing", async () => {
    const directory = await fixtureDirectory();
    await rehashManifest(directory);
    const manifestPath = path.join(directory, "subpack_manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      counts: Record<string, number>;
    };
    manifest.counts.sources = 999;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    expect(await validationFailure(directory)).toContain(
      "Manifest count sources does not match actual dataset.",
    );
  });

  it("rejects manifest drift after a canonical artifact edit", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A1-CLM-002"
        ? { ...record, expected_metric: "MODIFIED_WITHOUT_MANIFEST_REHASH" }
        : record,
    );
    expect(await validationFailure(directory)).toContain("Manifest drift for claims.jsonl.");
  });
});
