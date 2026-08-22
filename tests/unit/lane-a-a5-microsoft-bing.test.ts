import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);
const projectRoot = process.cwd();
const builderPath = path.join(
  projectRoot,
  "lib",
  "marketing-core",
  "lane-a",
  "build-a5-microsoft-bing.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a5-microsoft-bing.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a5");
const temporaryDirectories: string[] = [];
const canonicalArtifactFiles = [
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
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a5-"));
  temporaryDirectories.push(directory);
  await cp(bundlePath, directory, { recursive: true });
  return directory;
}

async function validationFailure(directory: string) {
  try {
    await execFile(process.execPath, [validatorPath, directory]);
    return "";
  } catch (error) {
    const result = error as { stdout?: string; stderr?: string; message: string };
    return `${result.stdout ?? ""}${result.stderr ?? ""}${result.message}`;
  }
}

async function updateJsonl(
  directory: string,
  fileName: string,
  change: (record: Record<string, unknown>, index: number) => Record<string, unknown>,
) {
  const filePath = path.join(directory, fileName);
  const rows = (await readFile(filePath, "utf8"))
    .trim()
    .split("\n")
    .map((line, index) => change(JSON.parse(line) as Record<string, unknown>, index));
  await writeFile(filePath, `${rows.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
}

async function rehashManifest(directory: string) {
  const manifestPath = path.join(directory, "subpack_manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    canonical_artifacts: { file: string; records: number; sha256: string }[];
    counts: Record<string, number>;
    content_hash: string;
  };
  for (const artifact of manifest.canonical_artifacts) {
    const content = await readFile(path.join(directory, artifact.file), "utf8");
    artifact.records = content.trim() ? content.trim().split("\n").length : 0;
    artifact.sha256 = sha256(content);
    manifest.counts[artifact.file.replace(/\.jsonl$/, "")] = artifact.records;
  }
  manifest.content_hash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

async function bundleSnapshot() {
  return Object.fromEntries(
    await Promise.all(
      ["subpack_manifest.json", ...canonicalArtifactFiles].map(async (fileName) => [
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

describe("Lane A A5 Microsoft Advertising and Bing", () => {
  it("validates the generated 15-source, 25-claim JSONL-only sub-pack", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A5 Microsoft/Bing validation passed.");
    expect(result.stdout).toContain("sources=15");
    expect(result.stdout).toContain("claims=25");
    expect(result.stdout).toContain("held_out_scenarios=5");
    expect(result.stdout).toContain("retrieval_tests=3");
  });

  it("rebuilds every canonical artifact and the manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied build directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a5-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `
      import { buildA5MicrosoftBing } from ${JSON.stringify(pathToFileURL(builderPath).href)};
      try { await buildA5MicrosoftBing({ directory: ${JSON.stringify(directory)} }); }
      catch (error) { console.log(error instanceof Error ? error.message : String(error)); }
    `;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A5 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects duplicate IDs", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 1 ? { ...record, source_id: "MC-A5-SRC-001" } : record,
    );
    expect(await validationFailure(directory)).toContain("sources.jsonl duplicates MC-A5-SRC-001");
  });

  it("rejects rights expansion after a manifest rehash", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) => ({
      ...record,
      permissions: { ...(record.permissions as Record<string, unknown>), create_embeddings: true },
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "has non-reference-only permission create_embeddings",
    );
  });

  it("rejects a missing exact source locator", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, exact_locator: "" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A5-EVD-001 lacks an exact locator");
  });

  it("rejects cross-wired evidence and claim references", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, claim_id: "MC-A5-CLM-002" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A5-EVD-001 is not reciprocally declared by MC-A5-CLM-002");
    expect(failure).toContain(
      "MC-A5-CLM-001 has a cross-wired supporting evidence link MC-A5-EVD-001",
    );
  });

  it("rejects an approved claim", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 0 ? { ...record, review_status: "APPROVED" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A5-CLM-001 must not be APPROVED");
  });

  it("rejects source and claim platform mismatch", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A5-SRC-013"
        ? { ...record, platform: "Bing Webmaster Tools" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-EVD-001 crosses source platform Bing Webmaster Tools with claim platform Microsoft Advertising API",
    );
  });

  it("rejects a false generic-conversion-to-purchase merge", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 3
        ? { ...record, target_kind: "CANONICAL_EVENT", canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A5 must not merge generic Microsoft conversion goals into purchase",
    );
  });

  it("rejects a semantically cross-wired Services Protocol source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A5-SRC-005"
        ? {
            ...record,
            title: "ReportRequest Data Object",
            canonical_url:
              "https://learn.microsoft.com/en-us/advertising/reporting-service/reportrequest?view=bingads-13",
            exact_locator: "Heading: ReportRequest Data Object; elements: ReturnOnlyCompleteData.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-SRC-005 has a semantic URL/title/locator mismatch; expected Bing Ads API Services Protocol",
    );
  });

  it("rejects a stale experiment EndDate locator", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A5-SRC-004"
        ? {
            ...record,
            exact_locator:
              "Heading: Experiment Data Object; elements: BaseCampaignId; TrafficSplitPercent; StartDate; EndDate means an exclusive boundary.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-SRC-004 has a semantic URL/title/locator mismatch; expected Experiment Data Object",
    );
  });

  it("requires Bing verification to use Getting Started checklist Step 2", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A5-SRC-008"
        ? {
            ...record,
            title: "Webmaster Support",
            canonical_url: "https://www.bing.com/webmasters/help/webmaster-support-24ab5ebf",
            exact_locator:
              "Heading: Support for webmasters and site owners; sections: Add and verify sites.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-SRC-008 has a semantic URL/title/locator mismatch; expected Getting Started Checklist",
    );
  });

  it("rejects a valid-but-wrong A0 cross-pack ID and file", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "cross_pack_references.jsonl", (record) =>
      record.reference_id === "MC-A5-XPK-009"
        ? {
            ...record,
            referenced_file: "attribution_terms.jsonl",
            referenced_id: "MC-A0-ATT-PLATFORM_REPORTING",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-XPK-009 has a wrong A0 file, ID, version, or reference kind",
    );
  });

  it.each([
    ["MC-A5-CLM-001", ["MC-A5-XPK-001"]],
    ["MC-A5-CLM-015", ["MC-A5-XPK-009"]],
    ["MC-A5-CLM-018", ["MC-A5-XPK-009"]],
    ["MC-A5-CLM-024", ["MC-A5-XPK-009"]],
  ])("rejects valid but semantically unrelated A0 links for %s", async (claimId, referenceIds) => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === claimId ? { ...record, cross_pack_reference_ids: referenceIds } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      `${claimId} has a semantic A0 cross-pack reference mismatch.`,
    );
  });

  it("rejects a legacy ViewThroughConversions source drift", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A5-SRC-015"
        ? {
            ...record,
            exact_locator:
              "Heading: CampaignPerformanceReportColumn Value Set; values: Impressions; Clicks; Conversions; ViewThroughConversions; Requirements: ReportingService.svc v13.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-SRC-015 has a semantic URL/title/locator mismatch; expected CampaignPerformanceReportColumn Value Set",
    );
  });

  it("rejects a deprecated ViewThroughConversions lifecycle reversal", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "lifecycle_records.jsonl", (record) =>
      record.lifecycle_id === "MC-A5-LCY-003" ? { ...record, status: "CURRENT" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-LCY-003 has a semantic lifecycle source/status/version/note mismatch.",
    );
  });

  it("rejects a qualification that points at another claim's evidence", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "qualifications.jsonl", (record) =>
      record.qualification_id === "MC-A5-QLF-023"
        ? { ...record, supporting_evidence_ids: ["MC-A5-EVD-024"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-QLF-023 has evidence, ID, or limitation from a different claim",
    );
  });

  it("rejects a mapping related-claim semantic cross-wire", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A5-MAP-001"
        ? { ...record, related_claim_id: "MC-A5-CLM-021" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A5-MAP-001 has a semantic platform/metric/claim/target cross-wire",
    );
  });

  it("rejects a generic lead goal mapped to qualified lead", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A5-MAP-007"
        ? {
            ...record,
            target_kind: "CANONICAL_EVENT",
            canonical_event_id: "MC-A0-EVT-QUALIFIED_LEAD",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A5 must not merge generic Microsoft leads into qualified lead",
    );
  });

  it("rejects platform reporting mapped to incrementality", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A5-MAP-006"
        ? { ...record, canonical_attribution_id: "MC-A0-ATT-INCREMENTALITY" }
        : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain(
      "MC-A5-MAP-006 has a semantic platform/metric/claim/target cross-wire",
    );
    expect(failure).toContain("A5 must preserve platform attribution versus incrementality");
  });

  it("rejects manifest drift without a rehash", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 1 ? { ...record, expected_metric: "DRIFT" } : record,
    );
    expect(await validationFailure(directory)).toContain("Manifest drift for claims.jsonl");
  });
});
