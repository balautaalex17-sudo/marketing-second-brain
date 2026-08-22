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
  "build-a10-secondary-platforms.mjs",
);
const validatorPath = path.join(
  projectRoot,
  "scripts",
  "validate-lane-a-a10-secondary-platforms.mjs",
);
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a10");
const temporaryDirectories: string[] = [];
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "platform_profiles.jsonl",
  "capability_matrix.jsonl",
  "cross_pack_references.jsonl",
  "platform_metric_mappings.jsonl",
  "coverage_matrix.jsonl",
  "lifecycle_records.jsonl",
  "claims.jsonl",
  "evidence.jsonl",
  "qualifications.jsonl",
  "challenge_records.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a10-"));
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
    artifact.records = content.trim().split("\n").length;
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

describe("Lane A A10 secondary paid platforms", () => {
  it("validates exactly two official packs and four deferred platforms", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A10 secondary-platform validation passed.");
    expect(result.stdout).toContain("sources=22");
    expect(result.stdout).toContain("platform_profiles=6");
    expect(result.stdout).toContain("claims=31");
    expect(result.stdout).toContain("evidence=44");
    expect(result.stdout).toContain("mappings=10");
    expect(result.stdout).toContain("supporting_batch_sources=91");
    expect(result.stdout).toContain("supporting_batch_claims=131");
  });

  it("rebuilds artifacts and manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a10-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve", "utf8");
    const script = `import { buildA10SecondaryPlatforms } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA10SecondaryPlatforms({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A10 output path");
    expect(await readFile(sentinel, "utf8")).toBe("preserve");
  });

  it("preserves query strings in exact canonical URL identity", async () => {
    const script = `import { exactCanonicalUrlKey } from ${JSON.stringify(pathToFileURL(builderPath).href)}; console.log(exactCanonicalUrlKey('https://example.com/docs?locale=en')); console.log(exactCanonicalUrlKey('https://example.com/docs?locale=ro'));`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout.trim().split(/\r?\n/)).toEqual([
      "https://example.com/docs?locale=en",
      "https://example.com/docs?locale=ro",
    ]);
  });

  it("rejects a stale or fabricated canonical source pin", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0
        ? {
            ...record,
            canonical_url: "https://developers.pinterest.com/docs/work-with-ads/fake/",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "stale, fabricated, or semantically incomplete source pin",
    );
  });

  it("rejects expanded rights on reference-only documentation", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0
        ? {
            ...record,
            permissions: {
              ...(record.permissions as object),
              create_embeddings: true,
            },
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "violates the REFERENCE_ONLY rights boundary",
    );
  });

  it("rejects a claim-source swap within Pinterest", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A10-EVD-003-01"
        ? {
            ...record,
            source_id: "MC-A10-SRC-004",
            source_version_id: "MC-A10-SRC-004:2026-08-22",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("primary source and evidence disagree");
  });

  it("rejects a Reddit capability wired to Pinterest evidence", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.platform === "Reddit" && record.capability === "RATE_LIMITS"
        ? { ...record, source_id: "MC-A10-SRC-006" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Reddit capability cross-wires another platform's source",
    );
  });

  it("rejects overstated Reddit policy-clause coverage", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.platform === "Reddit" && record.capability === "POLICY"
        ? {
            ...record,
            status: "COVERED_WITH_OFFICIAL_BOUNDARY",
            boundary: "Full policy clauses are covered.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Reddit policy capability must remain limited to applicability and review",
    );
  });

  it("rejects merging a Pinterest outbound click into a landing-page visit", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.platform === "Pinterest" && record.provider_term === "Outbound click"
        ? { ...record, canonical_id: "MC-A0-EVT-LANDING_PAGE_VISIT" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Pinterest outbound click must map narrowly to canonical click",
    );
  });

  it("rejects removing the conditional Pinterest Checkout purchase mapping", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.platform === "Pinterest" && record.provider_term === "Checkout"
        ? {
            ...record,
            conditional_canonical_id: null,
            mapping_status: "NO_CANONICAL_OUTCOME_MAPPING",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Pinterest Checkout must map conditionally to canonical Purchase",
    );
  });

  it("rejects a shallow Pinterest targeting source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.platform === "Pinterest" && record.capability === "TARGETING"
        ? { ...record, source_id: "MC-A10-SRC-001" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Pinterest:TARGETING is missing its required exact first-party capability source",
    );
  });

  it("rejects a shallow Pinterest format source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.platform === "Pinterest" && record.capability === "FORMATS"
        ? { ...record, source_id: "MC-A10-SRC-002" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Pinterest:FORMATS is missing its required exact first-party capability source",
    );
  });

  it("rejects a missing Pinterest experiments capability", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.platform === "Pinterest" && record.capability === "EXPERIMENTS"
        ? { ...record, capability: "UNSUPPORTED_PLACEHOLDER" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Pinterest minimum viable capability pack is incomplete",
    );
  });

  it("rejects Reddit reporting wired to attribution documentation", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.platform === "Reddit" && record.capability === "REPORTING"
        ? { ...record, source_id: "MC-A10-SRC-011" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Reddit:REPORTING is missing its required exact first-party capability source",
    );
  });

  it("rejects non-A0 primary ownership of the internal attribution boundary", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A10-CLM-022" ? { ...record, source_id: "MC-A10-SRC-004" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("primary source and evidence disagree");
  });

  it("rejects Pinterest Pixel terminology in held-out retrieval fixtures", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "held_out_scenarios.jsonl", (record) =>
      record.scenario_id === "MC-A10-SCN-003"
        ? { ...record, prompt: "Pinterest received Pixel and CAPI copies. Can both be counted?" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Pinterest measurement terminology must use Pinterest Tag",
    );
  });

  it("rejects merging a Reddit Lead into qualified lead", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.platform === "Reddit" && record.provider_term === "Lead"
        ? { ...record, conditional_canonical_id: "MC-A0-EVT-QUALIFIED_LEAD" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Reddit Lead must not map to qualified lead",
    );
  });

  it("rejects mapping a provider Purchase label directly to canonical purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.platform === "Reddit" && record.provider_term === "Purchase"
        ? { ...record, canonical_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Provider Purchase must not map directly to canonical purchase",
    );
  });

  it("rejects relabeling platform reporting as incrementality", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.platform === "Reddit" && record.provider_term === "Attributed conversion"
        ? { ...record, canonical_id: "MC-A0-ATT-INCREMENTALITY" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "maps platform reporting to incrementality",
    );
  });

  it("rejects fabricated challenge-search completion", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "challenge_records.jsonl", (record, index) =>
      index === 0
        ? {
            ...record,
            challenge_query_ids: ["MC-A10-QRY-001"],
            counterevidence_search_done: true,
            challenge_search_status: "COMPLETED",
            result: "NO_COUNTEREVIDENCE_FOUND",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "fabricates traceable challenge query evidence",
    );
  });

  it("rejects mechanics coverage fabricated for a deferred platform", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_profiles.jsonl", (record) =>
      record.platform === "X"
        ? { ...record, mechanics_claim_status: "SOURCE_SUPPORTED_CANDIDATE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "X deferred profile fabricates mechanics coverage",
    );
  });

  it("rejects a drifted scheduled Reddit lifecycle date", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "lifecycle_records.jsonl", (record) =>
      record.surface === "Campaign objective enums"
        ? { ...record, effective_at: "2026-09-21" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("Reddit objective lifecycle pin changed");
  });

  it("rejects fabricated supporting-batch source totals", async () => {
    const directory = await fixtureDirectory();
    const manifestPath = path.join(directory, "subpack_manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      source_target_snapshot: {
        supporting_batch: { post_a10_source_rows: number };
      };
    };
    manifest.source_target_snapshot.supporting_batch.post_a10_source_rows = 55;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    expect(await validationFailure(directory)).toContain(
      "supporting-batch source/claim totals are not dynamically reproducible",
    );
  });

  it("rejects an extra non-canonical output artifact", async () => {
    const directory = await fixtureDirectory();
    await writeFile(path.join(directory, "unsafe.csv"), "id\n1\n", "utf8");
    expect(await validationFailure(directory)).toContain(
      "unexpected, missing, or non-JSONL artifacts",
    );
  });
});
