import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { describe, expect, it } from "vitest";

import { conservativeSourcePermissions } from "@/lib/memory/types";
import {
  formatUtcDateTimeLocal,
  optionalUtcDateTimeLocal,
  parseUtcDateTimeLocal,
  sourcePermissionAllows,
  sourcePermissionsSchema,
  updateUtcDateTimeLocal,
} from "@/lib/memory/validation";

const run = promisify(execFile);
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const validator = path.join(projectRoot, "scripts", "validate-marketing-core.mjs");
const bundle = path.join(projectRoot, "data", "marketing-core-v0.1");

async function mutateJsonlRecord(
  directory: string,
  fileName: string,
  index: number,
  mutate: (record: Record<string, unknown>) => void,
) {
  const filePath = path.join(directory, fileName);
  const lines = (await readFile(filePath, "utf8")).trimEnd().split(/\r?\n/);
  const record = JSON.parse(lines[index]) as Record<string, unknown>;
  mutate(record);
  lines[index] = JSON.stringify(record);
  await writeFile(filePath, `${lines.join("\n")}\n`, "utf8");
}

describe("Marketing Core Phase 3 rights and bundle validator", () => {
  it("keeps reference-only material to metadata and original notes", () => {
    expect(sourcePermissionsSchema.parse({})).toEqual(conservativeSourcePermissions);
    expect(
      sourcePermissionAllows(
        "REFERENCE_ONLY",
        conservativeSourcePermissions,
        "storeOriginalSummary",
      ),
    ).toBe(true);
    expect(
      sourcePermissionAllows("REFERENCE_ONLY", conservativeSourcePermissions, "createEmbeddings"),
    ).toBe(false);
    expect(
      sourcePermissionAllows("REFERENCE_ONLY", conservativeSourcePermissions, "storeFullText"),
    ).toBe(false);
    expect(
      sourcePermissionAllows(
        "LICENSED_COMMERCIAL",
        { ...conservativeSourcePermissions, storeFullText: true },
        "storeFullText",
      ),
    ).toBe(true);
    expect(
      sourcePermissionAllows(
        "LICENSED_COMMERCIAL",
        { ...conservativeSourcePermissions, storeFullText: true },
        "storeFullText",
        "2020-01-01T00:00:00.000Z",
      ),
    ).toBe(false);
  });

  it("round-trips rights expiry as UTC and preserves an unchanged stored precision", () => {
    const storedInstant = "2026-08-21T13:45:12.123Z";
    const controlValue = "2026-08-21T13:45:12.123";
    const microsecondOriginal = "2026-08-21T13:45:12.123456Z";

    const originalTimeZone = process.env.TZ;
    try {
      for (const timeZone of ["UTC", "America/New_York", "Asia/Tokyo"]) {
        process.env.TZ = timeZone;
        expect(formatUtcDateTimeLocal(storedInstant)).toBe(controlValue);
        expect(formatUtcDateTimeLocal("2026-08-21T15:45:12.123+02:00")).toBe(controlValue);
        expect(parseUtcDateTimeLocal(controlValue)).toBe(storedInstant);
        expect(formatUtcDateTimeLocal(parseUtcDateTimeLocal(controlValue))).toBe(controlValue);
        expect(updateUtcDateTimeLocal(controlValue, microsecondOriginal)).toBeUndefined();
      }
    } finally {
      if (originalTimeZone === undefined) delete process.env.TZ;
      else process.env.TZ = originalTimeZone;
    }
    expect(parseUtcDateTimeLocal("2026-08-21T13:45")).toBe("2026-08-21T13:45:00.000Z");
    expect(parseUtcDateTimeLocal("2026-08-21T13:45:12")).toBe("2026-08-21T13:45:12.000Z");
    expect(parseUtcDateTimeLocal("2026-08-21T13:45:12.1")).toBe("2026-08-21T13:45:12.100Z");
    expect(updateUtcDateTimeLocal("2026-08-21T13:45:12.124", microsecondOriginal)).toBe(
      "2026-08-21T13:45:12.124Z",
    );
    expect(optionalUtcDateTimeLocal(undefined)).toBeUndefined();
    expect(updateUtcDateTimeLocal(undefined, microsecondOriginal)).toBeNull();
    expect(() => parseUtcDateTimeLocal("2026-02-30T13:45")).toThrow(
      "Rights expiry must be a valid UTC date and time.",
    );
    expect(() => parseUtcDateTimeLocal("2026-08-21 13:45")).toThrow(
      "Rights expiry must use UTC format YYYY-MM-DDTHH:mm[:ss[.sss]].",
    );
  });

  it("accepts the frozen candidate and fails closed when a reference-only source requests embeddings", async () => {
    const valid = await run(process.execPath, [validator, bundle]);
    expect(valid.stdout).toContain("Marketing Core candidate validation passed.");

    const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
    try {
      await cp(bundle, temporary, { recursive: true });
      const sourceFile = path.join(temporary, "sources.jsonl");
      const sourceText = await readFile(sourceFile, "utf8");
      await writeFile(
        sourceFile,
        sourceText.replace('"create_embeddings":false', '"create_embeddings":true'),
        "utf8",
      );
      await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
        stderr: expect.stringContaining("grants prohibited derived use for REFERENCE_ONLY"),
      });
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it("fails closed when an evidence location is blank", async () => {
    const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
    try {
      await cp(bundle, temporary, { recursive: true });
      const evidenceFile = path.join(temporary, "evidence.jsonl");
      const evidenceText = await readFile(evidenceFile, "utf8");
      await writeFile(
        evidenceFile,
        evidenceText.replace(/"location_reference":"[^"]+"/, '"location_reference":""'),
        "utf8",
      );
      await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
        stderr: expect.stringContaining("lacks an exact location reference"),
      });
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it("fails closed when source support or model-derived context is empty, cross-claim, or unproven", async () => {
    const cases = [
      {
        name: "has no source support",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "claims.jsonl", 0, (claim) => {
            claim.supporting_evidence_ids = [];
          }),
        error: "MC-CLM-001-A requires a nonempty supporting_evidence_ids array",
      },
      {
        name: "has no model-derived context",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "claims.jsonl", 1, (claim) => {
            claim.context_evidence_ids = [];
          }),
        error: "MC-CLM-001-B requires a nonempty context_evidence_ids array",
      },
      {
        name: "points to another claim's evidence",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "claims.jsonl", 0, (claim) => {
            claim.supporting_evidence_ids = ["MC-EVD-002"];
          }),
        error: "MC-CLM-001-A references evidence MC-EVD-002 for MC-CLM-001-B",
      },
      {
        name: "leaves evidence cross-claim",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "evidence.jsonl", 0, (item) => {
            item.claim_id = "MC-CLM-002-A";
          }),
        error: "MC-CLM-001-A references evidence MC-EVD-001 for MC-CLM-002-A",
      },
      {
        name: "counts title metadata as source support",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "claims.jsonl", 1, (claim) => {
            claim.supporting_evidence_ids = ["MC-EVD-002"];
          }),
        error: "MC-CLM-001-B must not list supporting evidence for a model-derived hypothesis",
      },
      {
        name: "removes context-only evidence role",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "evidence.jsonl", 1, (item) => {
            item.evidence_role = "SOURCE_SUPPORT";
          }),
        error: "MC-CLM-001-B has evidence MC-EVD-002 with invalid CONTEXT_ONLY metadata",
      },
      {
        name: "points evidence at a missing source",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "evidence.jsonl", 0, (item) => {
            item.source_id = "MC-SRC-MISSING";
          }),
        error: "MC-EVD-001 references missing source MC-SRC-MISSING",
      },
      {
        name: "points evidence at a missing source version",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "evidence.jsonl", 0, (item) => {
            item.source_version_id = "MC-SRC-999:v1";
          }),
        error: "MC-EVD-001 references missing source version MC-SRC-999:v1",
      },
    ];
    for (const testCase of cases) {
      const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
      try {
        await cp(bundle, temporary, { recursive: true });
        await testCase.mutate(temporary);
        await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
          stderr: expect.stringContaining(testCase.error),
        });
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
    }
  });

  it("fails closed when an anti-playbook loses model-derived provenance or semantic references", async () => {
    const cases = [
      {
        name: "relabels provenance as source support",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.provenance_status = "SOURCE_SUPPORTED";
          }),
        error: "MC-APB-001 must remain an unverified model-derived anti-playbook",
      },
      {
        name: "approves an unverified candidate",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.review_status = "APPROVED";
          }),
        error: "MC-APB-001 must remain an unverified model-derived anti-playbook",
      },
      {
        name: "omits source context",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            delete antiPlaybook.source_context_claim_ids;
          }),
        error: "MC-APB-001 requires a nonempty source_context_claim_ids array",
      },
      {
        name: "empties hypothesis input",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.hypothesis_input_claim_ids = [];
          }),
        error: "MC-APB-001 requires a nonempty hypothesis_input_claim_ids array",
      },
      {
        name: "swaps model-derived context into source context",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.source_context_claim_ids = ["MC-CLM-001-B"];
          }),
        error: "MC-APB-001 source context MC-CLM-001-B is not source supported",
      },
      {
        name: "uses source support as a hypothesis input",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.hypothesis_input_claim_ids = ["MC-CLM-001-A"];
          }),
        error: "MC-APB-001 hypothesis input MC-CLM-001-A is not model derived",
      },
      {
        name: "uses a claim ID where a candidate qualification is required",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.candidate_qualification_ids = ["MC-CLM-001-A"];
          }),
        error:
          "MC-APB-001 references missing candidate qualification MC-CLM-001-A in candidate_qualification_ids",
      },
      {
        name: "duplicates semantic context",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.source_context_claim_ids = ["MC-CLM-001-A", "MC-CLM-001-A"];
          }),
        error: "MC-APB-001 has duplicate source_context_claim_ids references",
      },
    ];
    for (const testCase of cases) {
      const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
      try {
        await cp(bundle, temporary, { recursive: true });
        await testCase.mutate(temporary);
        await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
          stderr: expect.stringContaining(testCase.error),
        });
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
    }
  });

  it("fails closed when a valid qualification does not link to its procedure or retrieval hypothesis", async () => {
    const cases = [
      {
        name: "playbook qualification is valid but unrelated",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "playbooks.jsonl", 0, (playbook) => {
            playbook.candidate_qualification_ids = ["MC-REL-002"];
          }),
        error: "MC-PBK-001 qualification MC-REL-002 does not link to a hypothesis_input_claim_id",
      },
      {
        name: "anti-playbook qualification is valid but unrelated",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "anti_playbooks.jsonl", 0, (antiPlaybook) => {
            antiPlaybook.candidate_qualification_ids = ["MC-REL-002"];
          }),
        error: "MC-APB-001 qualification MC-REL-002 does not link to a hypothesis_input_claim_id",
      },
      {
        name: "retrieval qualification is valid but unrelated",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (retrievalTest) => {
            retrievalTest.required_qualification_ids = ["MC-REL-002"];
          }),
        error: "MC-RET-001 qualification MC-REL-002 does not link to an expected_claim_id",
      },
    ];
    for (const testCase of cases) {
      const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
      try {
        await cp(bundle, temporary, { recursive: true });
        await testCase.mutate(temporary);
        await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
          stderr: expect.stringContaining(testCase.error),
        });
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
    }
  });

  it("fails closed when retrieval or scenario records reference missing or non-qualifying IDs", async () => {
    const cases = [
      {
        name: "has no expected claim",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
            test.expected_claim_ids = [];
          }),
        error: "MC-RET-001 requires a nonempty expected_claim_ids array",
      },
      {
        name: "references a missing expected claim",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
            test.expected_claim_ids = ["MC-CLM-MISSING"];
          }),
        error: "MC-RET-001 references missing claim MC-CLM-MISSING in expected_claim_ids",
      },
      {
        name: "has no expected playbook",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
            test.expected_playbook_ids = [];
          }),
        error: "MC-RET-001 requires a nonempty expected_playbook_ids array",
      },
      {
        name: "references a missing expected playbook",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
            test.expected_playbook_ids = ["MC-PBK-MISSING"];
          }),
        error: "MC-RET-001 references missing playbook MC-PBK-MISSING in expected_playbook_ids",
      },
      {
        name: "has no required qualification",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
            test.required_qualification_ids = [];
          }),
        error: "MC-RET-001 requires a nonempty required_qualification_ids array",
      },
      {
        name: "references a missing qualification",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
            test.required_qualification_ids = ["MC-REL-MISSING"];
          }),
        error:
          "MC-RET-001 references missing qualification MC-REL-MISSING in required_qualification_ids",
      },
      {
        name: "references a relationship that is no longer a qualification",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "claim_relationships.jsonl", 0, (relationship) => {
            relationship.relationship = "SUPPORTS";
          }),
        error: "MC-RET-001 requires a QUALIFIES relationship MC-REL-001",
      },
      {
        name: "has an empty scenario claim requirement",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "evaluation_scenarios.jsonl", 0, (scenario) => {
            scenario.required_claim_ids = [];
          }),
        error: "MC-SCN-001 requires a nonempty required_claim_ids array",
      },
      {
        name: "has a scenario claim requirement that does not exist",
        mutate: (temporary: string) =>
          mutateJsonlRecord(temporary, "evaluation_scenarios.jsonl", 0, (scenario) => {
            scenario.required_claim_ids = ["MC-CLM-MISSING"];
          }),
        error: "MC-SCN-001 references missing claim MC-CLM-MISSING in required_claim_ids",
      },
    ];
    for (const testCase of cases) {
      const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
      try {
        await cp(bundle, temporary, { recursive: true });
        await testCase.mutate(temporary);
        await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
          stderr: expect.stringContaining(testCase.error),
        });
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
    }
  });

  it("fails closed when an unsourced candidate qualification is relabeled or reported as sourced", async () => {
    const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
    try {
      await cp(bundle, temporary, { recursive: true });
      await mutateJsonlRecord(temporary, "claim_relationships.jsonl", 0, (relationship) => {
        relationship.provenance_status = "SOURCE_SUPPORTED";
      });
      await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
        stderr: expect.stringContaining("must declare unsourced model-derived provenance"),
      });
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it("fails closed when retrieval reports an unsourced qualification as sourced", async () => {
    const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
    try {
      await cp(bundle, temporary, { recursive: true });
      await mutateJsonlRecord(temporary, "retrieval_tests.jsonl", 0, (test) => {
        test.required_qualification_provenance_status = "SOURCE_SUPPORTED";
      });
      await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
        stderr: expect.stringContaining("must label required qualifications as unsourced"),
      });
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it("fails closed when a challenge search is marked complete without a traceable query", async () => {
    const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
    try {
      await cp(bundle, temporary, { recursive: true });
      const challengeFile = path.join(temporary, "challenge_queue.jsonl");
      const challengeText = await readFile(challengeFile, "utf8");
      await writeFile(
        challengeFile,
        challengeText.replace(
          '"counterevidence_search_done":false',
          '"counterevidence_search_done":true',
        ),
        "utf8",
      );
      await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
        stderr: expect.stringContaining("marks a search complete without traceable query evidence"),
      });
    } finally {
      await rm(temporary, { recursive: true, force: true });
    }
  });

  it("fails closed when the frozen artifact manifest has an omission, duplicate, extra, or count mismatch", async () => {
    const cases = [
      {
        name: "omits a canonical artifact",
        mutate: async (temporary: string) => {
          await rm(path.join(temporary, "evaluation_results.json"));
        },
        error: "Candidate bundle omits expected file evaluation_results.json",
      },
      {
        name: "duplicates a manifest entry",
        mutate: async (temporary: string) => {
          const releaseFile = path.join(temporary, "core_release.json");
          const release = JSON.parse(await readFile(releaseFile, "utf8"));
          release.imports.push({ ...release.imports[0] });
          await writeFile(releaseFile, `${JSON.stringify(release, null, 2)}\n`, "utf8");
        },
        error: "Release manifest contains duplicate artifact entries",
      },
      {
        name: "contains an unexpected artifact",
        mutate: async (temporary: string) => {
          await writeFile(path.join(temporary, "unexpected.json"), "{}\n", "utf8");
        },
        error: "Candidate bundle contains unexpected entry unexpected.json",
      },
      {
        name: "declares the wrong canonical record count",
        mutate: async (temporary: string) => {
          const releaseFile = path.join(temporary, "core_release.json");
          const release = JSON.parse(await readFile(releaseFile, "utf8"));
          release.imports[0].records += 1;
          await writeFile(releaseFile, `${JSON.stringify(release, null, 2)}\n`, "utf8");
        },
        error: "Release manifest mismatch for research_briefs.jsonl",
      },
    ];
    for (const testCase of cases) {
      const temporary = await mkdtemp(path.join(os.tmpdir(), "marketing-core-invalid-"));
      try {
        await cp(bundle, temporary, { recursive: true });
        await testCase.mutate(temporary);
        await expect(run(process.execPath, [validator, temporary])).rejects.toMatchObject({
          stderr: expect.stringContaining(testCase.error),
        });
      } finally {
        await rm(temporary, { recursive: true, force: true });
      }
    }
  });
});
