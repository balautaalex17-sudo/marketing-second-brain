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
  "build-a7-email-deliverability.mjs",
);
const validatorPath = path.join(
  projectRoot,
  "scripts",
  "validate-lane-a-a7-email-deliverability.mjs",
);
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a7");
const temporaryDirectories: string[] = [];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "deliverability_schema.jsonl",
  "provider_capabilities.jsonl",
  "cross_pack_references.jsonl",
  "email_event_mappings.jsonl",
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

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a7-"));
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

describe("Lane A A7 email and deliverability", () => {
  it("validates the generated official-source pack with three deep providers", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A7 email deliverability validation passed.");
    expect(result.stdout).toContain("sources=20");
    expect(result.stdout).toContain("claims=22");
    expect(result.stdout).toContain("held_out_scenarios=15");
    expect(result.stdout).toContain("retrieval_tests=12");
  });
  it("rebuilds JSONL artifacts and manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });
  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a7-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `import { buildA7EmailDeliverability } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA7EmailDeliverability({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A7 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });
  it("rejects duplicate source IDs", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 1 ? { ...record, source_id: "MC-A7-SRC-001" } : record,
    );
    expect(await validationFailure(directory)).toContain("sources.jsonl duplicates MC-A7-SRC-001");
  });
  it("rejects non-reference-only permission expansion", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) => ({
      ...record,
      permissions: { ...(record.permissions as Record<string, unknown>), create_embeddings: true },
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "has invalid source identity, rights, or workflow state",
    );
  });
  it("rejects a fabricated repository URL as an official source", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0
        ? {
            ...record,
            canonical_url: "https://github.com/openai/marketing-second-brain/fake-source",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "has invalid source identity, rights, or workflow state",
    );
  });
  it("rejects cross-wired provider mapping even when the claim exists", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "email_event_mappings.jsonl", (record, index) =>
      index === 0 ? { ...record, related_claim_id: "MC-A7-CLM-017", platform: "Postmark" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A7-MAP-001 is cross-wired to MC-A7-CLM-017");
    expect(failure).toContain(
      "MC-A7-MAP-001 crosses provider Postmark with claim-owned provider Mailgun",
    );
  });
  it("rejects a generic conversion mapped directly to purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "email_event_mappings.jsonl", (record, index) =>
      index === 11 ? { ...record, canonical_event_id: "MC-A0-EVT-PURCHASE" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A7-MAP-012 must keep generic conversion separate",
    );
  });
  it("rejects an invented provider outcome under a first-party mapping", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "email_event_mappings.jsonl", (record, index) =>
      index === 11 ? { ...record, platform_event: "Mailgun purchase" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A7-MAP-012 invents a provider outcome event under non-provider ownership",
    );
  });
  it("rejects cross-wired claim evidence", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, claim_id: "MC-A7-CLM-002" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("MC-A7-CLM-001 has cross-wired evidence");
  });
  it("rejects collapsed delivered and inboxed semantics", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "deliverability_schema.jsonl", (record) => ({
      ...record,
      non_equivalence_rules: ["open_or_click_is_not_business_outcome"],
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A7-SCH-001 lacks email lifecycle or non-equivalence boundaries",
    );
  });
  it("rejects a missing deferred-provider rationale", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "provider_capabilities.jsonl", (record) =>
      record.provider === "Klaviyo" ? { ...record, rationale: null } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Klaviyo must be DEFERRED_WITH_RATIONALE with a rationale",
    );
  });
  it("rejects manifest drift without rehash", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 1 ? { ...record, expected_metric: "DRIFT" } : record,
    );
    expect(await validationFailure(directory)).toContain("Manifest drift for claims.jsonl");
  });
  it("rejects obsolete RFC 7489 as current DMARC evidence", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 2
        ? { ...record, canonical_url: "https://www.rfc-editor.org/rfc/rfc7489.html" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A7-SRC-003 retains obsolete RFC 7489 as current DMARC evidence",
    );
  });
  it("rejects stale Yahoo and Microsoft source snapshots", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) => {
      if (index === 6)
        return { ...record, canonical_url: "https://senders.yahooinc.com/requirements/" };
      if (index === 8) return { ...record, published_or_updated_at: "2026-07-03" };
      return record;
    });
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A7-SRC-007 has drifted from its current semantic source pin");
    expect(failure).toContain("MC-A7-SRC-009 has drifted from its current semantic source pin");
  });
  it("rejects provider-version mismatch and invented source dates", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) => {
      if (index === 4) return { ...record, published_or_updated_at: "2026-08-22" };
      if (index === 10)
        return { ...record, api_or_product_version: "SENDGRID_EVENT_WEBHOOK_CURRENT" };
      return record;
    });
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A7-SRC-005 has drifted from its current semantic source pin");
    expect(failure).toContain("MC-A7-SRC-011 has drifted from its current semantic source pin");
  });
  it("rejects Postmark suppression crossed with stream classification", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 21 ? { ...record, source_id: "MC-A7-SRC-015" } : record,
    );
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 21
        ? {
            ...record,
            source_id: "MC-A7-SRC-015",
            source_version_id: "MC-A7-SRC-015:2026-08-22",
            exact_locator:
              "Heading: Introduction; transactional versus broadcast Message Streams, sender signature, bounces, opens, and spam complaints.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A7-CLM-022 is cross-wired from its required current semantic source MC-A7-SRC-020",
    );
  });
  it("rejects lifecycle source swaps", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "lifecycle_records.jsonl", (record, index) =>
      index === 0
        ? {
            ...record,
            source_id: "MC-A7-SRC-012",
            source_version_id: "MC-A7-SRC-012:2026-08-22",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A7-LCY-001 has drifted from its event-to-source semantic pin",
    );
  });
});
