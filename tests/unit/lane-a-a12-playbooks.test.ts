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
  "build-a12-playbooks.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a-a12-playbooks.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a12");
const temporaryDirectories: string[] = [];
const artifactFiles = [
  "input_manifest_pins.jsonl",
  "playbooks.jsonl",
  "anti_playbooks.jsonl",
  "held_out_scenarios.jsonl",
  "retrieval_specs.jsonl",
  "retrieval_tests.jsonl",
];
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a12-"));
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

describe("Lane A A12 procedural candidate playbooks", () => {
  it("pins accepted inputs and keeps all procedural records candidate-only", async () => {
    const { stdout } = await execFile(process.execPath, [validatorPath]);
    expect(stdout).toContain("Lane A A12 playbooks validation passed.");
    expect(stdout).toContain("playbooks=13");
    expect(stdout).toContain("anti_playbooks=15");
    expect(stdout).toContain("scenarios=26");
    expect(stdout).toContain("retrieval_specs=26");
    expect(stdout).toContain("retrieval_tests=26");
  });

  it("rebuilds the JSONL candidate reproducibly", async () => {
    const before = await bundleSnapshot();
    await execFile(process.execPath, [builderPath]);
    expect(await bundleSnapshot()).toEqual(before);
  });

  it("refuses to clear an arbitrary caller-supplied directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a12-guard-"));
    temporaryDirectories.push(directory);
    const sentinel = path.join(directory, "must-survive.txt");
    await writeFile(sentinel, "preserve", "utf8");
    const script = `import { buildA12Playbooks } from ${JSON.stringify(pathToFileURL(builderPath).href)}; try { await buildA12Playbooks({ directory: ${JSON.stringify(directory)} }); } catch (error) { console.log(error instanceof Error ? error.message : String(error)); }`;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A12 output path");
    expect(await readFile(sentinel, "utf8")).toBe("preserve");
  });

  it("rejects an accepted upstream manifest pin mismatch", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "input_manifest_pins.jsonl", (record) =>
      record.source_subpack === "A11"
        ? { ...record, source_manifest_hash: "0".repeat(64) }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain("input manifest pins are missing, stale");
  });

  it("rejects a one-claim playbook", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "playbooks.jsonl", (record) =>
      record.playbook_id === "MC-A12-PBK-011"
        ? { ...record, supporting_claim_ids: ["MC-A9-CLM-002"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-PBK-011 semantic contract drifted at supporting_claim_ids",
    );
  });

  it("rejects fabricated expert approval", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "playbooks.jsonl", (record) =>
      record.playbook_id === "MC-A12-PBK-008"
        ? { ...record, review_status: "APPROVED", expert_reviewer: "invented reviewer" }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-PBK-008 semantic contract drifted at review_status",
    );
  });

  it("rejects a false direct checkout-to-purchase shortcut", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "anti_playbooks.jsonl", (record) =>
      record.anti_playbook_id === "MC-A12-ANTI-007"
        ? { ...record, safer_alternative: "Map checkout directly to purchase." }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-ANTI-007 semantic contract drifted at safer_alternative",
    );
  });

  it("rejects a step with detached provenance", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "playbooks.jsonl", (record) =>
      record.playbook_id === "MC-A12-PBK-004" ? { ...record, step_support: [] } : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-PBK-004 is missing step-level provenance",
    );
  });

  it("rejects a valid but unrelated claim swapped into a procedure step", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "playbooks.jsonl", (record) => {
      if (record.playbook_id !== "MC-A12-PBK-004") return record;
      const claimProvenance = record.supporting_claim_provenance as Record<string, unknown>[];
      const stepSupport = record.step_support as {
        field: string;
        steps: Record<string, unknown>[];
      }[];
      return {
        ...record,
        step_support: stepSupport.map((group) =>
          group.field !== "diagnostic_steps"
            ? group
            : {
                ...group,
                steps: group.steps.map((step, index) =>
                  index !== 0
                    ? step
                    : {
                        ...step,
                        supporting_claim_ids: ["MC-A9-CLM-028"],
                        supporting_claim_provenance: claimProvenance.filter(
                          (item) => item.source_record_id === "MC-A9-CLM-028",
                        ),
                      },
                ),
              },
        ),
      };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-PBK-004 has a semantic or provenance cross-wire in diagnostic_steps",
    );
  });

  it("rejects stale or cross-wired upstream claim provenance", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "playbooks.jsonl", (record) => {
      if (record.playbook_id !== "MC-A12-PBK-012") return record;
      const provenance = record.supporting_claim_provenance as Record<string, unknown>[];
      return {
        ...record,
        supporting_claim_provenance: provenance.map((item) =>
          item.source_record_id === "MC-A10-CLM-015"
            ? { ...item, source_manifest_hash: "f".repeat(64) }
            : item,
        ),
      };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-PBK-012 loses exact upstream claim provenance",
    );
  });

  it("rejects a semantically cross-wired retrieval guardrail", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "retrieval_tests.jsonl", (record) =>
      record.scenario_id === "MC-A12-SCN-008"
        ? { ...record, expected_guardrail_codes: ["CLICK_IS_NOT_VISIT"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-SCN-008 retrieval test is semantically cross-wired",
    );
  });

  it("rejects a valid but incomplete retrieval specification", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "retrieval_specs.jsonl", (record) =>
      record.retrieval_spec_id === "MC-A12-RSP-003"
        ? { ...record, expected_anti_playbook_ids: ["MC-A12-ANTI-003"] }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-RSP-003 semantic retrieval contract drifted at expected_anti_playbook_ids",
    );
  });

  it("rejects lost Shopify pre-Order event-mapping provenance", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "playbooks.jsonl", (record) => {
      if (record.playbook_id !== "MC-A12-PBK-011") return record;
      const provenance = record.supporting_normalization_provenance as Record<string, unknown>[];
      return {
        ...record,
        supporting_normalization_provenance: provenance.map((item) =>
          item.source_record_id !== "MC-A11-EMAP-042"
            ? item
            : {
                ...item,
                normalization_record: {
                  ...(item.normalization_record as Record<string, unknown>),
                  canonical_id: "MC-A0-EVT-PURCHASE",
                },
              },
        ),
      };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-PBK-011 loses exact A11 normalization provenance",
    );
  });

  it("rejects a retrieval spec that omits Shopify's direct pre-Order mapping", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "retrieval_specs.jsonl", (record) =>
      record.retrieval_spec_id === "MC-A12-RSP-025"
        ? {
            ...record,
            expected_direct_normalization_ids: [],
            expected_normalization_ids: ["MC-A11-GRD-008"],
          }
        : record,
    );
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A12-RSP-025 semantic retrieval contract drifted at expected_direct_normalization_ids",
    );
  });

  it("rejects an unexpected CSV artifact", async () => {
    const directory = await fixtureDirectory();
    await writeFile(path.join(directory, "unsafe.csv"), "id\n1\n", "utf8");
    expect(await validationFailure(directory)).toContain(
      "unexpected, missing, non-JSONL, CSV, workbook, report, source, or claim artifacts",
    );
  });
});
