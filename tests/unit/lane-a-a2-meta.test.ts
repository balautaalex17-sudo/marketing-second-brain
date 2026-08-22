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
const builderPath = path.join(projectRoot, "lib", "marketing-core", "lane-a", "build-a2-meta.mjs");
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a2-meta.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a2");
const temporaryDirectories: string[] = [];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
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

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a2-"));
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

describe("Lane A A2 Meta ecosystem", () => {
  it("validates the generated 27-source, 39-claim JSONL-only sub-pack", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A2 Meta validation passed.");
    expect(result.stdout).toContain("sources=27");
    expect(result.stdout).toContain("claims=39");
    expect(result.stdout).toContain("held_out_scenarios=8");
    expect(result.stdout).toContain("retrieval_tests=4");
  });

  it("rebuilds every JSONL artifact and the manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied build directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a2-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `
      import { buildA2Meta } from ${JSON.stringify(pathToFileURL(builderPath).href)};
      try { await buildA2Meta({ directory: ${JSON.stringify(directory)} }); }
      catch (error) { console.log(error instanceof Error ? error.message : String(error)); }
    `;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A2 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects duplicate IDs", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 1 ? { ...record, source_id: "MC-A2-SRC-001" } : record,
    );
    const failure = await validationFailure(directory);
    expect(failure).toContain("sources.jsonl duplicates MC-A2-SRC-001");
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

  it("rejects a missing evidence locator", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, exact_locator: "" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A2-EVD-001 lacks an exact locator");
  });

  it("rejects cross-wired claim and evidence references", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, claim_id: "MC-A2-CLM-002" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A2-EVD-001 is not reciprocally declared by MC-A2-CLM-002");
    expect(failure).toContain(
      "MC-A2-CLM-001 has a cross-wired supporting evidence link MC-A2-EVD-001",
    );
  });

  it("rejects an approved unsupported claim", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 0 ? { ...record, review_status: "APPROVED" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A2-CLM-001 must not be APPROVED");
  });

  it("rejects source and claim platform mismatch", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0 ? { ...record, platform: "Meta Ads" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-EVD-001 crosses source platform Meta Ads with claim platform Meta Pixel",
    );
  });

  it("rejects a false generic-results-to-purchase metric merge", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 3
        ? { ...record, target_kind: "CANONICAL_EVENT", canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A2 must not merge generic Meta results into purchase",
    );
  });

  it("rejects a semantically cross-wired attribution source URL and title", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A2-SRC-008"
        ? {
            ...record,
            title: "Advantage+ audience",
            canonical_url: "https://www.facebook.com/business/ads/meta-advantage-plus/audience",
            exact_locator:
              "Heading: Advantage+ audience; sections: Audience suggestions; Audience controls.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SRC-008 has a semantic URL/title/locator mismatch; expected About attribution models and attribution settings",
    );
  });

  it("rejects a stale Page Not Found Pixel source URL", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A2-SRC-001"
        ? {
            ...record,
            title: "Meta Pixel implementation",
            canonical_url: "https://developers.facebook.com/docs/meta-pixel/implementation",
            exact_locator:
              "Heading: Meta Pixel implementation; sections: Install base code; Track events.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SRC-001 has a semantic URL/title/locator mismatch; expected Get Started",
    );
  });

  it("rejects a stale pinned date on a current CAPI source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A2-SRC-002"
        ? { ...record, published_or_updated_at: "2026-06-28" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SRC-002 has a semantic URL/title/locator mismatch; expected Using the API",
    );
  });

  it("rejects the former campaign-hierarchy relation for impressions even though that claim exists", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A2-MAP-001"
        ? { ...record, related_claim_id: "MC-A2-CLM-007" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-MAP-001 has a semantically incorrect metric/claim mapping",
    );
  });

  it("rejects the former objective-setup relation for clicks even though that claim exists", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A2-MAP-002"
        ? { ...record, related_claim_id: "MC-A2-CLM-008" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-MAP-002 has a semantically incorrect metric/claim mapping",
    );
  });

  it("rejects the former non-PageView standard-events claim while its claim ID still exists", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A2-CLM-003"
        ? {
            ...record,
            statement:
              "Meta documents standard event names for common actions such as Purchase and Lead.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-MAP-003 has a semantically incorrect metric/claim mapping",
    );
  });

  it("rejects the former objective-setup relation for generic results/conversions", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A2-MAP-004"
        ? { ...record, related_claim_id: "MC-A2-CLM-008" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-MAP-004 has a semantically incorrect metric/claim mapping",
    );
  });

  it("rejects the former objective-setup relation for a Lead event", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A2-MAP-005"
        ? { ...record, related_claim_id: "MC-A2-CLM-008" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-MAP-005 has a semantically incorrect metric/claim mapping",
    );
  });

  it("rejects an Advantage+ audience claim that bypasses the audience source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "coverage_matrix.jsonl", (record) =>
      record.claim_id === "MC-A2-CLM-016" ? { ...record, source_id: "MC-A2-SRC-006" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-COV-ADVANTAGE_AUDIENCE_CONTROLS must retain its fixed atomic claim/evidence/source taxonomy chain",
    );
  });

  it("rejects an Insights limits claim pinned to the overview page", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "coverage_matrix.jsonl", (record) =>
      record.claim_id === "MC-A2-CLM-028" ? { ...record, source_id: "MC-A2-SRC-009" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-COV-INSIGHTS_API must retain its fixed atomic claim/evidence/source taxonomy chain",
    );
  });

  it("rejects removal of the Ad Library business-outcome qualification", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "qualifications.jsonl", (record) =>
      record.claim_id === "MC-A2-CLM-034"
        ? { ...record, statement: "Ad Library lists active ads." }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-CLM-034 must keep the Ad Library business-outcome limitation in its qualification",
    );
  });

  it("rejects repaired standard-Lead scenario drift", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "held_out_scenarios.jsonl", (record) =>
      record.scenario_id === "MC-A2-SCN-002"
        ? { ...record, required_claim_ids: ["MC-A2-CLM-003", "MC-A2-CLM-006"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SCN-002 must preserve the standard Lead versus qualified-lead boundary claim",
    );
  });

  it("rejects a CAPI server-fields claim pinned to the deduplication document", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A2-SRC-002"
        ? {
            ...record,
            title: "Handling Duplicate Pixel and Conversions API Events",
            canonical_url:
              "https://developers.facebook.com/documentation/ads-commerce/conversions-api/deduplicate-pixel-and-server-events",
            exact_locator:
              "Heading: Handling Duplicate Pixel and Conversions API Events; sections: event_name and event_id matching.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SRC-002 has a semantic URL/title/locator mismatch; expected Using the API",
    );
  });

  it("rejects a lift claim pinned to the A/B-test document", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A2-SRC-011"
        ? {
            ...record,
            title: "About A/B Testing",
            canonical_url: "https://www.facebook.com/business/help/1738164643098669",
            exact_locator:
              "Heading: About A/B Testing; sections: Control group; Test group; success metric.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SRC-011 has a semantic URL/title/locator mismatch; expected About lift and holdouts in Facebook advertising tests",
    );
  });

  it("rejects a Business Tools claim pinned to Graph Platform Terms", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A2-SRC-015"
        ? {
            ...record,
            title: "Platform Terms",
            canonical_url: "https://developers.facebook.com/terms/",
            exact_locator: "Heading: Platform Terms; sections: Permissions; access tokens.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A2-SRC-015 has a semantic URL/title/locator mismatch; expected Meta Business Tools Terms",
    );
  });

  it("rejects manifest drift without a rehash", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 1 ? { ...record, expected_metric: "DRIFT" } : record,
    );
    expect(await validationFailure(directory)).toContain("Manifest drift for claims.jsonl");
  });
});
