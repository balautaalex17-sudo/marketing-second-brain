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
  "build-a13-evaluation-release.mjs",
);
const validatorPath = path.join(
  projectRoot,
  "scripts",
  "validate-lane-a-a13-evaluation-release.mjs",
);
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a13");
const temporaryDirectories: string[] = [];
const artifactFiles = [
  "input_manifest_pins.jsonl",
  "semantic_upstream_pins.jsonl",
  "evaluation_scenarios.jsonl",
  "retrieval_tests.jsonl",
  "evaluation_runs.jsonl",
  "release_gates.jsonl",
  "rollback_records.jsonl",
  "release_decisions.jsonl",
];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a13-"));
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
  change: (record: Record<string, unknown>, index: number) => Record<string, unknown> | null,
) {
  const filePath = path.join(directory, fileName);
  const rows = (await readFile(filePath, "utf8"))
    .trim()
    .split("\n")
    .map((line, index) => change(JSON.parse(line) as Record<string, unknown>, index))
    .filter((record): record is Record<string, unknown> => record !== null);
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
    const body = await readFile(path.join(directory, artifact.file), "utf8");
    artifact.records = body.trim().split("\n").filter(Boolean).length;
    artifact.sha256 = sha256(body);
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
      ["subpack_manifest.json", ...artifactFiles].map(async (fileName) => [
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

describe("Lane A A13 deterministic evaluation and candidate release", () => {
  it("freezes the minimum evaluation set while keeping the lane candidate-only", async () => {
    const { stdout } = await execFile(process.execPath, [validatorPath]);
    expect(stdout).toContain("a13_artifact_status=PASSED");
    expect(stdout).toContain("scenarios=104");
    expect(stdout).toContain("retrieval_tests=26");
    expect(stdout).toContain("executed_local_runs=2");
    expect(stdout).toContain("lane_release_state=CANDIDATE");
    const manifest = JSON.parse(
      await readFile(path.join(bundlePath, "subpack_manifest.json"), "utf8"),
    ) as { canonical_artifacts: unknown[]; manifest_boundary: { included: string } };
    expect(manifest.canonical_artifacts).toHaveLength(8);
    expect(manifest.manifest_boundary.included).toBe(
      "Eight canonical A13 JSONL evaluation and candidate-release artifacts.",
    );
  });

  it("rebuilds the frozen JSONL candidate reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a13-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve", "utf8");
    const script = `import { buildA13EvaluationRelease } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA13EvaluationRelease({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A13 output path");
    expect(await readFile(sentinel, "utf8")).toBe("preserve");
  });

  it("rejects a stale accepted manifest pin", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "input_manifest_pins.jsonl", (record) =>
      record.source_subpack === "A12"
        ? { ...record, source_manifest_hash: "0".repeat(64) }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("input manifest pins are missing, stale");
  });

  it("rejects fewer than 104 frozen scenarios", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evaluation_scenarios.jsonl", (record, index) =>
      index === 103 ? null : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("insufficient held-out scenarios");
  });

  it("rejects reintroduction of nonexistent A12 scenario 020", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evaluation_scenarios.jsonl", (record, index) =>
      index === 0 ? { ...record, source_scenario_id: "MC-A12-SCN-020" } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic expectation");
  });

  it("rejects a valid but cross-domain playbook substitution", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evaluation_scenarios.jsonl", (record, index) =>
      index === 0 ? { ...record, required_playbook_ids: ["MC-A12-PBK-009"] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic expectation");
  });

  it("rejects stale A12 origin-record hashes", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evaluation_scenarios.jsonl", (record, index) => {
      if (index !== 0) return record;
      const provenance = record.a12_record_provenance as Record<string, unknown>[];
      return {
        ...record,
        a12_record_provenance: provenance.map((item, itemIndex) =>
          itemIndex === 0 ? { ...item, source_record_sha256: "f".repeat(64) } : item,
        ),
      };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("exact provenance drifted");
  });

  it("rejects a semantically cross-wired local retrieval result", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "retrieval_tests.jsonl", (record, index) =>
      index === 2 ? { ...record, resolved_guardrail_codes: ["CLICK_IS_NOT_VISIT"] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantically cross-wired");
  });

  it("rejects a zero score on an unexecuted model run", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evaluation_runs.jsonl", (record) =>
      record.evaluation_run_id === "MC-A13-RUN-003"
        ? { ...record, metrics: { accuracy: 0 } }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("fake scores");
  });

  it("rejects non-null model configuration on an unexecuted run", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evaluation_runs.jsonl", (record) =>
      record.evaluation_run_id === "MC-A13-RUN-005"
        ? { ...record, model_config: { model: "not-run" } }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("fake scores, status, approval");
  });

  it("rejects missing runner configuration on a purported local execution", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "retrieval_tests.jsonl", (record, index) =>
      index === 0 ? { ...record, runner_config: null } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("runner/provenance metadata");
  });

  it("rejects a fabricated released decision", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "release_decisions.jsonl", (record) => ({
      ...record,
      decision: "RELEASED",
      lane_release_state: "PASSED",
      production_release: true,
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("release decision is unsafe");
  });

  it("rejects fabricated human approval", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "release_decisions.jsonl", (record) => ({
      ...record,
      human_approved: true,
      approver: "invented reviewer",
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("invents a score/approval");
  });

  it("rejects unauthorized full-text or embedding use", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "release_decisions.jsonl", (record) => ({
      ...record,
      rights_use: {
        full_text_ingestion_authorized: true,
        embedding_generation_authorized: true,
        status: "APPROVED",
      },
    }));
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("release decision is unsafe");
  });

  it("rejects missing rollback metadata", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "rollback_records.jsonl", () => null);
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("rollback metadata is missing");
  });

  it("rejects drift in the exact A1/A9/A11 semantic pins", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "semantic_upstream_pins.jsonl", (record) =>
      record.semantic_pin_id === "MC-A13-SEM-006"
        ? { ...record, source_record_sha256: "a".repeat(64) }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic pins or origin hashes drifted");
  });

  it.each([
    ["MC-A13-SEM-001", { related_claim_id: "MC-A1-CLM-002" }],
    ["MC-A13-SEM-002", { related_claim_id: "MC-A1-CLM-003" }],
    ["MC-A13-SEM-005", { provider_state: "checkout_started" }],
    ["MC-A13-SEM-006", { provider_term: "checkout_started" }],
  ])("rejects restored semantic cross-wire in %s", async (semanticPinId, changedFields) => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "semantic_upstream_pins.jsonl", (record) =>
      record.semantic_pin_id === semanticPinId
        ? {
            ...record,
            expected_fields: {
              ...(record.expected_fields as Record<string, unknown>),
              ...changedFields,
            },
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic pins or origin hashes drifted");
  });

  it("rejects restoring the old A1 MAP005 claim cross-wire", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "semantic_upstream_pins.jsonl", (record) =>
      record.semantic_pin_id === "MC-A13-SEM-003"
        ? {
            ...record,
            expected_fields: {
              ...(record.expected_fields as Record<string, unknown>),
              related_claim_id: "MC-A1-CLM-005",
            },
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic pins or origin hashes drifted");
  });

  it("rejects restoring the old A1 MAP006 claim cross-wire", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "semantic_upstream_pins.jsonl", (record) =>
      record.semantic_pin_id === "MC-A13-SEM-004"
        ? {
            ...record,
            expected_fields: {
              ...(record.expected_fields as Record<string, unknown>),
              related_claim_id: "MC-A1-CLM-006",
            },
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic pins or origin hashes drifted");
  });

  it("rejects restoring legacy A1 CLM003 provenance in A11 GRD003", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "semantic_upstream_pins.jsonl", (record) => {
      if (record.semantic_pin_id !== "MC-A13-SEM-007") return record;
      const fields = record.expected_fields as {
        upstream_provenance: Record<string, unknown>[];
      };
      return {
        ...record,
        expected_fields: {
          ...fields,
          upstream_provenance: fields.upstream_provenance.map((item, itemIndex) =>
            itemIndex === 1 ? { ...item, source_record_id: "MC-A1-CLM-003" } : item,
          ),
        },
      };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("semantic pins or origin hashes drifted");
  });

  it("rejects canonical artifact hash drift", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "release_gates.jsonl", (record, index) =>
      index === 0 ? { ...record, evidence: "changed without manifest update" } : record,
    );
    expect(await validationFailure(directory)).toContain("release gates contain");
  });

  it("rejects an unexpected CSV artifact", async () => {
    const directory = await fixtureDirectory();
    await writeFile(path.join(directory, "unsafe.csv"), "id\n1\n", "utf8");
    expect(await validationFailure(directory)).toContain("unexpected, missing, non-JSONL, CSV");
  });
});
