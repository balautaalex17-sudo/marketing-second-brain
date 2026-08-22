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
  "build-a11-normalization.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a11-normalization.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a11");
const temporaryDirectories: string[] = [];
const canonicalArtifactFiles = [
  "input_manifest_pins.jsonl",
  "canonical_measurement_anchors.jsonl",
  "canonical_platform_hierarchy.jsonl",
  "platform_hierarchy_mappings.jsonl",
  "objective_mappings.jsonl",
  "event_mappings.jsonl",
  "metric_mappings.jsonl",
  "attribution_mappings.jsonl",
  "attribution_boundary_records.jsonl",
  "api_authentication_mappings.jsonl",
  "lifecycle_and_state_mappings.jsonl",
  "normalization_guardrails.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
function hasSourceRecord(record: Record<string, unknown>, sourceRecordId: string) {
  const provenance = record.upstream_provenance;
  return (
    Array.isArray(provenance) &&
    provenance.some(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        (item as { source_record_id?: string }).source_record_id === sourceRecordId,
    )
  );
}

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a11-"));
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

describe("Lane A A11 cross-platform normalization", () => {
  it("pins every accepted pack and preserves all supported map rows", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A11 normalization validation passed.");
    expect(result.stdout).toContain("pins=11");
    expect(result.stdout).toContain("events=53");
    expect(result.stdout).toContain("metrics=59");
    expect(result.stdout).toContain("attribution_boundaries=2");
    expect(result.stdout).toContain("scenarios=12");
  });

  it("rebuilds the JSONL candidate reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a11-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve", "utf8");
    const script = `import { buildA11Normalization } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA11Normalization({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A11 output path");
    expect(await readFile(sentinel, "utf8")).toBe("preserve");
  });

  it("rejects an exact upstream manifest pin mismatch", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "input_manifest_pins.jsonl", (record) =>
      record.source_subpack === "A10"
        ? { ...record, source_manifest_hash: "0".repeat(64) }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("missing exact A10 manifest pin");
  });

  it("rejects a Meta click mapped as a landing-page visit", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "metric_mappings.jsonl", (record) =>
      record.normalization_id === "MC-A11-MMAP-010"
        ? { ...record, canonical_id: "MC-A0-EVT-LANDING_PAGE_VISIT" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "changes a provider term, platform, canonical target, or mapping status",
    );
  });

  it("rejects turning a generic platform result into a direct purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "metric_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A1-MAP-002")
        ? { ...record, canonical_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "changes a provider term, platform, canonical target, or mapping status",
    );
  });

  it("rejects an obsolete A1 claim pin on a normalized metric", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "metric_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A1-MAP-001")
        ? {
            ...record,
            upstream_provenance: (record.upstream_provenance as Record<string, unknown>[]).map(
              (item) =>
                item.source_record_id === "MC-A1-CLM-199"
                  ? { ...item, source_record_id: "MC-A1-CLM-002" }
                  : item,
            ),
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "uses an obsolete or cross-wired A1 claim pin for MC-A1-MAP-001",
    );
  });

  it("rejects an obsolete A1 claim pin on a normalized event projection", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A1-MAP-001")
        ? {
            ...record,
            upstream_provenance: (record.upstream_provenance as Record<string, unknown>[]).map(
              (item) =>
                item.source_record_id === "MC-A1-CLM-199"
                  ? { ...item, source_record_id: "MC-A1-CLM-002" }
                  : item,
            ),
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "uses an obsolete or cross-wired A1 claim pin for MC-A1-MAP-001",
    );
  });

  it("rejects an obsolete A1 claim pin on the generic-conversion guardrail", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "normalization_guardrails.jsonl", (record) =>
      record.code === "GENERIC_CONVERSION_IS_NOT_PURCHASE"
        ? {
            ...record,
            upstream_provenance: (record.upstream_provenance as Record<string, unknown>[]).map(
              (item) =>
                item.source_record_id === "MC-A1-CLM-200"
                  ? { ...item, source_record_id: "MC-A1-CLM-003" }
                  : item,
            ),
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "GENERIC_CONVERSION_IS_NOT_PURCHASE must retain repaired A1 CLM-200 provenance",
    );
  });

  it("rejects a Meta PageView turned into a direct owned visit", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "metric_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A2-MAP-003")
        ? { ...record, canonical_id: "MC-A0-EVT-LANDING_PAGE_VISIT" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "changes a provider term, platform, canonical target, or mapping status",
    );
  });

  it("rejects a Shopify order object mapped as a settled purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A9-MAP-002")
        ? { ...record, canonical_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "changes a provider term, platform, canonical target, or mapping status",
    );
  });

  it("rejects restoring Shopify's obsolete checkout_started provider term", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A9-MAP-001")
        ? { ...record, provider_term: "checkout_started" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "changes a provider term, platform, canonical target, or mapping status",
    );
  });

  it("rejects missing nested Shopify normalization-claim provenance", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A9-MAP-001")
        ? { ...record, normalization_claim_provenance: [] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "is missing or cross-wires nested normalization-claim provenance",
    );
  });

  it("rejects wrong nested Shopify normalization-claim provenance", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A9-MAP-001")
        ? {
            ...record,
            normalization_claim_provenance: (
              record.normalization_claim_provenance as Record<string, unknown>[]
            ).map((item) =>
              item.source_record_id === "MC-A9-CLM-024"
                ? { ...item, source_manifest_hash: "0".repeat(64) }
                : item,
            ),
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "has missing or wrong nested normalization-claim provenance for MC-A9-CLM-024",
    );
  });

  it("rejects a Pinterest Checkout label turned into a direct purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "metric_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A10-MAP-002")
        ? { ...record, canonical_id: "MC-A0-EVT-PURCHASE", conditional_canonical_id: null }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "changes a provider term, platform, canonical target, or mapping status",
    );
  });

  it("rejects platform attribution relabeled as incrementality", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "attribution_mappings.jsonl", (record) =>
      record.canonical_id === "MC-A0-ATT-PLATFORM_REPORTING"
        ? { ...record, canonical_id: "MC-A0-ATT-INCREMENTALITY" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("falsely maps incrementality");
  });

  it("rejects a made-up A8 state transition", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "lifecycle_and_state_mappings.jsonl", (record) =>
      record.normalization_kind === "SEARCH_STATE" && record.provider_term === "INDEXED"
        ? { ...record, allowed_next_states: ["RANKED"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "must not gain allowed-next-state transitions",
    );
  });

  it("rejects a semantically cross-wired retrieval guardrail", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "retrieval_tests.jsonl", (record) =>
      record.scenario_id === "MC-A11-SCN-004"
        ? { ...record, required_guardrail_codes: ["CLICK_IS_NOT_VISIT"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "retrieval guardrails are semantically cross-wired for MC-A11-SCN-004",
    );
  });

  it("rejects Microsoft view-through reporting relabeled as incrementality", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "attribution_boundary_records.jsonl", (record) =>
      hasSourceRecord(record, "MC-A5-CLM-022")
        ? { ...record, canonical_attribution_ids: ["MC-A0-ATT-INCREMENTALITY"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Microsoft attribution boundary changed or maps incrementality for MC-A5-CLM-022",
    );
  });

  it("rejects Pinterest quota semantics relabeled as OAuth", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "api_authentication_mappings.jsonl", (record) =>
      hasSourceRecord(record, "MC-A10-CLM-006")
        ? { ...record, canonical_api_concept: "OAUTH_OR_ACCESS_TOKEN" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "provider token and quota semantics were merged or cross-wired",
    );
  });

  it("rejects LinkedIn campaign-group equivalence with a campaign", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_hierarchy_mappings.jsonl", (record) =>
      record.platform_or_system === "LinkedIn Campaign Manager" &&
      record.provider_term === "campaign group"
        ? { ...record, non_equivalent_to_provider_terms: [] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("must not become interchangeable");
  });

  it("rejects an unrecognized generated artifact", async () => {
    const directory = await fixtureDirectory();
    await writeFile(path.join(directory, "unsafe.csv"), "id\n1\n", "utf8");
    expect(await validationFailure(directory)).toContain(
      "unexpected, missing, or non-JSONL artifacts",
    );
  });
});
