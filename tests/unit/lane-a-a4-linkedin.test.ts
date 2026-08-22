import { execFile as execFileCallback } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promisify } from "node:util";

const execFile = promisify(execFileCallback);
const projectRoot = process.cwd();
const builderPath = path.join(
  projectRoot,
  "lib",
  "marketing-core",
  "lane-a",
  "build-a4-linkedin.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a4-linkedin.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a4");
const temporaryDirectories: string[] = [];

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a4-"));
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
  change: (record: Record<string, unknown>, index: number) => Record<string, unknown>,
) {
  const filePath = path.join(directory, fileName);
  const rows = (await readFile(filePath, "utf8"))
    .trim()
    .split("\n")
    .map((line, index) => change(JSON.parse(line) as Record<string, unknown>, index));
  await writeFile(filePath, `${rows.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
async function rehashManifest(directory: string) {
  const manifestPath = path.join(directory, "subpack_manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    canonical_artifacts: { file: string; records: number; sha256: string }[];
    content_hash: string;
  };
  for (const artifact of manifest.canonical_artifacts) {
    const content = await readFile(path.join(directory, artifact.file), "utf8");
    artifact.records = content.trim() ? content.trim().split("\n").length : 0;
    artifact.sha256 = sha256(content);
  }
  manifest.content_hash = sha256(
    manifest.canonical_artifacts
      .map((artifact) => `${artifact.file}:${artifact.sha256}`)
      .join("\n"),
  );
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
}

beforeAll(async () => {
  await execFile(process.execPath, [builderPath]);
});
afterAll(async () => {
  await Promise.all(
    temporaryDirectories.map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("Lane A A4 LinkedIn candidate", () => {
  it("validates the generated deterministic LinkedIn pack", async () => {
    expect(await validationFailure(bundlePath)).toBe("");
  });

  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a4-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `import { buildA4LinkedIn } from ${JSON.stringify(pathToFileUrl(builderPath))}; try { await buildA4LinkedIn({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A4 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects duplicate IDs", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 1 ? { ...record, source_id: "MC-A4-SRC-001" } : record,
    );
    expect(await validationFailure(directory)).toContain("sources.jsonl duplicates MC-A4-SRC-001");
  });

  it("rejects rights expansion", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A4-SRC-001"
        ? {
            ...record,
            permissions: {
              ...(record.permissions as Record<string, boolean>),
              create_embeddings: true,
            },
          }
        : record,
    );
    expect(await validationFailure(directory)).toContain(
      "MC-A4-SRC-001 has non-reference-only permission create_embeddings",
    );
  });

  it("rejects an evidence locator that is missing or cross-wired", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) =>
      record.evidence_id === "MC-A4-EVD-001" ? { ...record, exact_locator: "" } : record,
    );
    expect(await validationFailure(directory)).toContain("MC-A4-EVD-001 lacks an exact locator");
  });

  it("rejects wrong subpack and source-platform cross-wiring", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A4-CLM-001"
        ? { ...record, subpack: "A3", platform: "TikTok Ads" }
        : record,
    );
    await rehashManifest(directory);
    const output = await validationFailure(directory);
    expect(output).toContain("MC-A4-CLM-001 belongs to A3, not A4");
    expect(output).toContain(
      "MC-A4-EVD-001 crosses source platform LinkedIn Campaign Manager with claim platform TikTok Ads",
    );
  });

  it("rejects approved claims", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A4-CLM-001" ? { ...record, review_status: "APPROVED" } : record,
    );
    expect(await validationFailure(directory)).toContain("MC-A4-CLM-001 must not be APPROVED");
  });

  it("rejects a false generic-conversion to purchase merge", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A4-MAP-005"
        ? { ...record, target_kind: "CANONICAL_EVENT", canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A4 must not merge generic conversion value into purchase",
    );
  });

  it("rejects an unknown A0 cross-pack reference", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "cross_pack_references.jsonl", (record) =>
      record.reference_id === "MC-A4-XPK-001"
        ? { ...record, referenced_id: "MC-A0-EVT-NOT-REAL" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A4-XPK-001 references a missing or malformed A0 canonical record",
    );
  });

  it("rejects manifest nondeterminism", async () => {
    const directory = await fixtureDirectory();
    const manifestPath = path.join(directory, "subpack_manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
    manifest.generated_at = "2026-08-23T00:00:00.000Z";
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    expect(await validationFailure(directory)).toContain(
      "A4 manifest generated_at must remain the deterministic access snapshot",
    );
  });

  it("rejects a same-platform source swap", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A4-SRC-001"
        ? {
            ...record,
            title: "Campaign budgets and bidding",
            canonical_url:
              "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads/account-structure/create-and-manage-campaigns?view=li-lms-2026-07",
            exact_locator: "Heading: Create and Manage Campaigns; sections: Budgeting",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A4-SRC-001 violates semantic source pin",
    );
  });

  it("rejects a map-to-claim semantic pin swap", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A4-MAP-001"
        ? { ...record, related_claim_id: "MC-A4-CLM-010" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A4-MAP-001 violates semantic mapping pin",
    );
  });

  it("rejects an optimization claim for the reporting clicks metric", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A4-MAP-002"
        ? { ...record, related_claim_id: "MC-A4-CLM-005" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A4-MAP-002 violates semantic mapping pin",
    );
  });

  it("rejects API-version drift from the pinned documentation view", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A4-SRC-005"
        ? {
            ...record,
            canonical_url:
              "https://learn.microsoft.com/en-us/linkedin/marketing/integrations/ads-reporting/conversions-api?view=li-lms-2026-06",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A4-SRC-005 has API version drift");
  });

  it("rejects a lifecycle source cross-wire", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "lifecycle_records.jsonl", (record) =>
      record.lifecycle_id === "MC-A4-LCY-002"
        ? {
            ...record,
            source_id: "MC-A4-SRC-010",
            source_version_id: "MC-A4-SRC-010:2026-08-22",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A4-LCY-002 violates lifecycle source/product semantic pin",
    );
  });

  it("rejects stale title and locator metadata", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A4-SRC-009"
        ? { ...record, title: "Targeting", exact_locator: "Heading: Targeting" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A4-SRC-009 violates semantic source pin (stale title/locator)",
    );
  });
});

function pathToFileUrl(filePath: string) {
  return new URL(`file:///${filePath.replaceAll("\\", "/")}`).href;
}
