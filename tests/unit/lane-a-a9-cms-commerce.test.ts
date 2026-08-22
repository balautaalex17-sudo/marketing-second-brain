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
  "build-a9-cms-commerce.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a9-cms-commerce.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a9");
const temporaryDirectories: string[] = [];
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "system_profiles.jsonl",
  "commerce_event_schema.jsonl",
  "capability_matrix.jsonl",
  "cross_pack_references.jsonl",
  "event_mappings.jsonl",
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
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a9-"));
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

describe("Lane A A9 CMS and commerce", () => {
  it("validates three deep systems and explicit deferred systems", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A9 CMS/commerce validation passed.");
    expect(result.stdout).toContain("sources=25");
    expect(result.stdout).toContain("system_profiles=7");
    expect(result.stdout).toContain("capability_matrix=51");
    expect(result.stdout).toContain("claims=36");
    expect(result.stdout).toContain("retrieval_tests=12");
  });
  it("rebuilds artifacts and manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });
  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a9-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve", "utf8");
    const script = `import { buildA9CmsCommerce } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA9CmsCommerce({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A9 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve");
  });
  it("rejects a stale or fabricated official source pin", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0 ? { ...record, canonical_url: "https://shopify.dev/docs/fake-product" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "stale, fabricated, or semantically incomplete source pin",
    );
  });
  it("rejects order-created mapped directly to purchase", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      record.provider_state === "Order"
        ? { ...record, canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "order objects must not map directly to purchase",
    );
  });
  it("rejects restoring Shopify checkout_started as an Order-only provider event", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      record.event_mapping_id === "MC-A9-MAP-001"
        ? { ...record, provider_state: "checkout_started" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A9-MAP-001 violates its semantic provider-state/mechanics-claim pin",
    );
  });
  it("rejects unrelated mapping claim swaps even when source and evidence are swapped together", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) => {
      if (record.event_mapping_id === "MC-A9-MAP-003")
        return {
          ...record,
          source_id: "MC-A9-SRC-021",
          source_version_id: "MC-A9-SRC-021:2026-08-22",
          mechanics_claim_id: "MC-A9-CLM-033",
          mechanics_evidence_id: "MC-A9-EVD-033",
        };
      if (record.event_mapping_id === "MC-A9-MAP-011")
        return {
          ...record,
          source_id: "MC-A9-SRC-021",
          source_version_id: "MC-A9-SRC-021:2026-08-22",
          mechanics_claim_id: "MC-A9-CLM-033",
          mechanics_evidence_id: "MC-A9-EVD-033",
        };
      return record;
    });
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain(
      "MC-A9-MAP-003 violates its semantic provider-state/mechanics-claim pin",
    );
    expect(failure).toContain(
      "MC-A9-MAP-011 violates its semantic provider-state/mechanics-claim pin",
    );
  });
  it("rejects a refund object mapped directly to settled refund", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      record.provider_state === "Refund object"
        ? { ...record, canonical_event_id: "MC-A0-EVT-REFUND" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Refund object must not map directly to settled canonical refund",
    );
  });
  it("rejects loss of consent withdrawal state", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "commerce_event_schema.jsonl", (record) => ({
      ...record,
      consent_mapping: {
        ...(record.consent_mapping as object),
        required_fields: ["purpose", "state", "recorded_at", "jurisdiction", "policy_version"],
      },
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "fails to preserve withdrawal-aware consent",
    );
  });
  it("rejects collapsed order and paid lifecycle states", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "commerce_event_schema.jsonl", (record) => ({
      ...record,
      non_equivalence_rules: (record.non_equivalence_rules as string[]).filter(
        (rule) => rule !== "order_is_not_paid",
      ),
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("Commerce schema lacks order_is_not_paid");
  });
  it("rejects CMS publication mapped to a business event", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "event_mappings.jsonl", (record) =>
      record.system === "WordPress"
        ? { ...record, canonical_event_id: "MC-A0-EVT-PURCHASE" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "WordPress publication must not map to a business event",
    );
  });
  it("rejects pretending WordPress core has native orders", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "capability_matrix.jsonl", (record) =>
      record.system === "WordPress" && record.capability === "ORDERS"
        ? { ...record, status: "COVERED_WITH_OFFICIAL_BOUNDARY" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "WordPress core orders must remain NOT_NATIVE_WORDPRESS_CORE",
    );
  });
  it("rejects removing the webhook-telemetry boundary", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "commerce_event_schema.jsonl", (record) => ({
      ...record,
      non_equivalence_rules: (record.non_equivalence_rules as string[]).filter(
        (rule) => rule !== "webhook_delivery_is_not_business_outcome",
      ),
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Commerce schema lacks webhook_delivery_is_not_business_outcome",
    );
  });
});
