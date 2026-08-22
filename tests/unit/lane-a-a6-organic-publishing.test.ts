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
  "build-a6-organic-publishing.mjs",
);
const validatorPath = path.join(
  projectRoot,
  "scripts",
  "validate-lane-a-a6-organic-publishing.mjs",
);
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a6");
const temporaryDirectories: string[] = [];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "publishing_schema.jsonl",
  "platform_capabilities.jsonl",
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

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a6-"));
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

describe("Lane A A6 organic publishing", () => {
  it("validates the generated 15-source, 22-claim JSONL-only sub-pack", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A6 organic publishing validation passed.");
    expect(result.stdout).toContain("sources=15");
    expect(result.stdout).toContain("claims=22");
    expect(result.stdout).toContain("held_out_scenarios=6");
    expect(result.stdout).toContain("retrieval_specs=4");
    expect(result.stdout).toContain("retrieval_tests=14");
  });

  it("rebuilds every JSONL artifact and the manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied build directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a6-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `
      import { buildA6OrganicPublishing } from ${JSON.stringify(pathToFileURL(builderPath).href)};
      try { await buildA6OrganicPublishing({ directory: ${JSON.stringify(directory)} }); }
      catch (error) { console.log(error instanceof Error ? error.message : String(error)); }
    `;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A6 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects duplicate source IDs", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 1 ? { ...record, source_id: "MC-A6-SRC-001" } : record,
    );
    expect(await validationFailure(directory)).toContain("sources.jsonl duplicates MC-A6-SRC-001");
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
    expect(await validationFailure(directory)).toContain("MC-A6-EVD-001 lacks an exact locator");
  });

  it("rejects cross-wired claim and evidence references", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record, index) =>
      index === 0 ? { ...record, claim_id: "MC-A6-CLM-002" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A6-EVD-001 is not reciprocally declared by MC-A6-CLM-002");
    expect(failure).toContain(
      "MC-A6-CLM-001 has a cross-wired supporting evidence link MC-A6-EVD-001",
    );
  });

  it("rejects an approved unsupported claim", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 0 ? { ...record, review_status: "APPROVED" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-CLM-001 has invalid ownership, evidence, vendor, or approval state",
    );
  });

  it("rejects source and claim platform mismatch", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0 ? { ...record, platform: "Instagram" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain(
      "MC-A6-EVD-001 crosses source platform Instagram with claim platform Facebook",
    );
  });

  it("rejects collapsing Instagram Login and Facebook Login into one Page requirement", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 3
        ? {
            ...record,
            statement:
              "Instagram Content Publishing requires an eligible professional account connected to a Facebook Page and Page access token.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-CLM-004 must distinguish Instagram Login User-token/scopes from Facebook Login Page-token/connected-Page requirements",
    );
  });

  it("rejects the superseded Facebook Page Insights URL and old field aliases", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 11
        ? {
            ...record,
            canonical_url: "https://developers.facebook.com/documentation/pages-api/insights",
            exact_locator: "Heading: Page Insights; page_reach; page_post_engagements.",
          }
        : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A6-SRC-012 uses a known dead or superseded canonical URL");
    expect(failure).toContain("MC-A6-SRC-012 must use the current audited canonical URL");
    expect(failure).toContain("MC-A6-SRC-012 must pin current Get Page Insights fields");
  });

  it("rejects an Instagram media-insights record that omits its deprecation condition", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A6-CLM-021"
        ? {
            ...record,
            statement: "Instagram Media Insights documents reach, views, and impressions.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-CLM-021 must state the documented impressions deprecation condition",
    );
  });

  it("rejects fabricated aggregate aliases in exact platform metric mappings", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record) =>
      record.mapping_id === "MC-A6-MAP-011" ? { ...record, platform_metric: "watch_time" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-MAP-011 has an invalid pinned platform, metric, claim, source, or target semantic",
    );
  });

  it("rejects treating the A0 normalization boundary as vendor documentation", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) =>
      record.claim_id === "MC-A6-CLM-019"
        ? {
            ...record,
            evidence_grade: "OFFICIAL_SOURCE_SUPPORTED",
            vendor_sourced: true,
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-CLM-019 has invalid ownership, evidence, vendor, or approval state",
    );
  });

  it("rejects unsupported Facebook and YouTube capability claims", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_capabilities.jsonl", (record) => {
      if (record.platform === "Facebook")
        return { ...record, webhooks: "Meta Webhooks can subscribe to Page fields." };
      if (record.platform === "YouTube")
        return {
          ...record,
          supported_post_types: [...(record.supported_post_types as string[]), "CAPTION_TRACK"],
        };
      return record;
    });
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("Facebook must not assert a Page webhook capability");
    expect(failure).toContain(
      "YouTube must not assert caption, update, delete, report-abuse, or webhook capabilities",
    );
  });

  it("rejects a stale update date or fabricated YouTube Metrics locator", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) =>
      record.source_id === "MC-A6-SRC-015"
        ? {
            ...record,
            published_or_updated_at: "2020-01-01",
            exact_locator: "Heading: Metrics; aggregate_watch_time; platform_total_likes.",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-SRC-015 must pin the current YouTube exact metric names",
    );
  });

  it("rejects a false engagement-to-purchase metric merge", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 0 ? { ...record, canonical_event_id: "MC-A0-EVT-PURCHASE" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A6 must not merge organic engagement into commercial outcomes",
    );
  });

  it("rejects an existing but unrelated numeric-suffix claim", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 0 ? { ...record, related_claim_id: "MC-A6-CLM-001" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-MAP-001 has an invalid pinned platform, metric, claim, source, or target semantic",
    );
  });

  it("rejects an unsupported aggregate platform mapping", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 0 ? { ...record, platform: "Facebook/Instagram/TikTok" } : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("MC-A6-MAP-001 has an invalid pinned platform");
    expect(failure).toContain("must use one platform owner, not an aggregate platform label");
  });

  it("rejects reporting mapped to incrementality", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 10
        ? {
            ...record,
            target_kind: "CANONICAL_ATTRIBUTION",
            canonical_attribution_id: "MC-A0-ATT-INCREMENTALITY",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "A6 must not map organic platform reporting to incrementality",
    );
  });

  it("rejects an invented platform attribution metric", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_metric_mappings.jsonl", (record, index) =>
      index === 0 ? { ...record, platform_metric: "organic_platform_attribution" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A6-MAP-001 must not invent an unsupported platform attribution metric",
    );
  });

  it("rejects a missing deferral rationale", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "platform_capabilities.jsonl", (record) =>
      record.platform === "Reddit" ? { ...record, rationale: null } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "Reddit must be DEFERRED_WITH_RATIONALE with a rationale",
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
