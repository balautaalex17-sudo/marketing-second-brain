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
  "build-a8-seo-geo.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a8-seo-geo.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a8");
const temporaryDirectories: string[] = [];
const canonicalArtifactFiles = [
  "search_queries.jsonl",
  "sources.jsonl",
  "search_control_schema.jsonl",
  "crawler_controls.jsonl",
  "cross_pack_references.jsonl",
  "state_mappings.jsonl",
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
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a8-"));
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

describe("Lane A A8 SEO and official GEO mechanics", () => {
  it("validates the unique-source and cross-pack candidate", async () => {
    const result = await execFile(process.execPath, [validatorPath]);
    expect(result.stdout).toContain("Lane A A8 SEO/GEO validation passed.");
    expect(result.stdout).toContain("sources=9");
    expect(result.stdout).toContain("claims=20");
    expect(result.stdout).toContain("held_out_scenarios=12");
    expect(result.stdout).toContain("retrieval_tests=10");
  });
  it("rebuilds artifacts and manifest reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });
  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a8-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve this unrelated directory", "utf8");
    const script = `import { buildA8SeoGeo } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA8SeoGeo({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A8 output");
    expect(await readFile(sentinel, "utf8")).toBe("preserve this unrelated directory");
  });
  it("maps display subpack IDs to the lowercase on-disk directory", async () => {
    const script = `import { laneASubpackDirectory } from ${JSON.stringify(pathToFileURL(builderPath).href)}; console.log(laneASubpackDirectory("A1"));`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout.trim()).toBe("a1");
  });
  it("rejects a stale or fabricated current source pin", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record, index) =>
      index === 0
        ? { ...record, canonical_url: "https://developers.google.com/search/docs/fake-googlebot" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "stale, fabricated, or semantically incomplete current source pin",
    );
  });
  it("rejects collapsed submitted and indexed states", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "search_control_schema.jsonl", (record) => ({
      ...record,
      non_equivalence_rules: (record.non_equivalence_rules as string[]).filter(
        (rule) => rule !== "submitted_is_not_discovered",
      ),
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "search schema lacks submitted_is_not_discovered",
    );
  });
  it("rejects structured-data-to-ranking overclaim", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 6
        ? { ...record, statement: "Valid structured data will rank every page." }
        : record,
    );
    await rehashManifest(directory);
    const failure = await validationFailure(directory);
    expect(failure).toContain("semantically drifted atomic contract");
    expect(failure).toContain("makes an unsupported guarantee");
  });
  it("rejects crawler access being treated as AI citation", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "search_control_schema.jsonl", (record) => ({
      ...record,
      non_equivalence_rules: (record.non_equivalence_rules as string[]).filter(
        (rule) => rule !== "crawler_access_is_not_ai_citation",
      ),
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "search schema lacks crawler_access_is_not_ai_citation",
    );
  });
  it("rejects Search Console metrics being labeled a business outcome", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record, index) =>
      index === 7 ? { ...record, statement: "Search Console clicks prove revenue." } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantically drifted atomic contract");
  });
  it("rejects missing lifecycle non-equivalence", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "state_mappings.jsonl", (record, index) =>
      index === 0 ? { ...record, non_equivalent_to: ["DISCOVERED"] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "collapses or invents a search lifecycle state",
    );
  });
  it("rejects a swapped challenge query pin", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "challenge_records.jsonl", (record, index) =>
      index === 3 ? { ...record, challenge_query_ids: ["MC-A8-QRY-001"] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic challenge query pin");
  });
  it("rejects qualification evidence cross-wiring", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "qualifications.jsonl", (record, index) =>
      index === 0 ? { ...record, supporting_evidence_ids: ["MC-A8-EVD-002"] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "cross-wired or semantically unsupported qualification",
    );
  });
  it("rejects a monotonic state-machine allowance", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "state_mappings.jsonl", (record, index) =>
      index === 0
        ? {
            ...record,
            allowed_next_states: ["DISCOVERED"],
            state_model: "MONOTONIC_URL_STATE_MACHINE",
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "collapses or invents a search lifecycle state",
    );
  });
});
