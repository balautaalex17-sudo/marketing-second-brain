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
  "build-a3-tiktok.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a3-tiktok.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a3");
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
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a3-"));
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
  const entries = await Promise.all(
    ["subpack_manifest.json", ...canonicalArtifactFiles].map(async (fileName) => [
      fileName,
      sha256(await readFile(path.join(bundlePath, fileName), "utf8")),
    ]),
  );
  return Object.fromEntries(entries);
}

beforeAll(async () => {
  await execFile(process.execPath, [builderPath]);
});

afterAll(async () => {
  await Promise.all(
    temporaryDirectories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("Lane A A3 TikTok ecosystem", () => {
  it("validates the generated 25-source, 34-claim JSONL-only sub-pack", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A3 TikTok validation passed.");
    expect(result.stdout).toContain("sources=25");
    expect(result.stdout).toContain("claims=34");
    expect(result.stdout).toContain("held_out_scenarios=10");
    expect(result.stdout).toContain("retrieval_tests=5");
  });

  it("rebuilds every JSONL artifact and the manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied build directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a3-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `import { buildA3TikTok } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA3TikTok({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A3 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects duplicate IDs", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 1 ? { ...record, source_id: "MC-A3-SRC-001" } : record,
    );
    expect(await validationFailure(directory)).toContain("sources.jsonl duplicates MC-A3-SRC-001");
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

  it("rejects a missing locator and cross-wired evidence", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, claim_id: "MC-A3-CLM-002", exact_locator: "" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A3-EVD-001 is not reciprocally declared by MC-A3-CLM-002");
    expect(failure).toContain("MC-A3-EVD-001 lacks an exact locator");
    expect(failure).toContain(
      "MC-A3-CLM-001 has a cross-wired supporting evidence link MC-A3-EVD-001",
    );
  });

  it("rejects an approved claim and wrong platform ownership", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 0 ? { ...record, review_status: "APPROVED" } : record,
    );
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0 ? { ...record, platform: "TikTok Pixel" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A3-CLM-001 must not be APPROVED");
    expect(failure).toContain(
      "MC-A3-EVD-001 crosses source platform TikTok Pixel with claim platform TikTok Ads",
    );
  });

  it("rejects a false generic-event-to-purchase merge and attribution merge", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 3
        ? { ...record, target_kind: "CANONICAL_EVENT", canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : index === 4
          ? { ...record, canonical_attribution_id: "MC-A0-ATT-INCREMENTALITY" }
          : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain(
      "A3 must not merge generic TikTok events into purchase or qualified lead",
    );
    expect(failure).toContain("A3 must preserve platform attribution versus incrementality");
  });

  it("rejects unused sources", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 15
        ? {
            ...record,
            source_id: "MC-A3-SRC-099",
            source_version_id: "MC-A3-SRC-099:2026-08-22",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A3-SRC-099 is an unused official source",
    );
  });

  it("rejects invalid A0 cross-pack references", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "cross_pack_references.jsonl", (record, index) =>
      index === 0 ? { ...record, referenced_id: "MC-A0-EVT-NOT_REAL" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A3-XPK-001 references a missing or malformed A0 canonical event",
    );
  });

  it("rejects platform and semantic metric cross-wires", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 0
        ? { ...record, related_claim_id: "MC-A3-CLM-003" }
        : index === 1
          ? { ...record, platform: "TikTok Events" }
          : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A3-MAP-001 is semantically incompatible with MC-A3-CLM-003");
    expect(failure).toContain(
      "MC-A3-MAP-002 platform TikTok Events does not match related claim platform TikTok Ads",
    );
  });

  it("rejects missing evaluation negative invariants", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "held_out_scenarios.jsonl", (record, index) =>
      index === 6
        ? {
            ...record,
            required_response_labels: (record.required_response_labels as string[]).filter(
              (label) => label !== "DO_NOT_EQUATE_ATTRIBUTION_WITH_INCREMENTALITY",
            ),
          }
        : record,
    );
    await updateJsonl(directory, "retrieval_tests.jsonl", (record, index) =>
      index === 3 ? { ...record, must_not_state: "" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain(
      "A3 API_ATTRIBUTION scenario must retain its source-backed claims and negative-response labels",
    );
    expect(failure).toContain("MC-A3-RET-004 lacks a negative must-not invariant");
  });

  it("rejects Upload-only evidence for Direct Post settings", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A3-CLM-025"
        ? {
            ...record,
            statement:
              "Direct Post lets authorized creators publish with caption, hashtag, and audience settings.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A3-CLM-025 cannot claim Direct Post caption/hashtag/audience settings from Upload-only SRC-017 evidence",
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
