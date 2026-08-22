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
  "build-a0-measurement.mjs",
);
const validatorPath = path.join(projectRoot, "scripts", "validate-lane-a.mjs");
const bundlePath = path.join(projectRoot, "data", "marketing-core-v0.2-candidate", "lane-a", "a0");
const temporaryDirectories: string[] = [];

async function fixtureDirectory() {
  const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a0-"));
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
  change: (record: Record<string, unknown>) => Record<string, unknown>,
) {
  const filePath = path.join(directory, fileName);
  const rows = (await readFile(filePath, "utf8"))
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line) as Record<string, unknown>)
    .map(change);
  await writeFile(filePath, `${rows.map((record) => JSON.stringify(record)).join("\n")}\n`, "utf8");
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function csv(rows: Record<string, unknown>[]) {
  const headers = [...new Set(rows.flatMap((record) => Object.keys(record)))];
  const quote = (value: unknown) => {
    const text =
      value === null || value === undefined
        ? ""
        : typeof value === "string"
          ? value
          : JSON.stringify(value);
    return `"${text.replaceAll('"', '""')}"`;
  };
  return `${headers.join(",")}\n${rows
    .map((record) => headers.map((header) => quote(record[header])).join(","))
    .join("\n")}\n`;
}

async function rehashManifest(directory: string) {
  const manifestPath = path.join(directory, "subpack_manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    canonical_artifacts: { file: string; records: number; sha256: string }[];
    content_hash: string;
  };
  for (const artifact of manifest.canonical_artifacts) {
    const jsonlPath = path.join(directory, artifact.file);
    const content = await readFile(jsonlPath, "utf8");
    const rows = content
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    await writeFile(
      path.join(directory, artifact.file.replace(/\.jsonl$/, ".csv")),
      csv(rows),
      "utf8",
    );
    artifact.records = rows.length;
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

describe("Lane A A0 measurement foundation", () => {
  it("validates the generated deterministic measurement pack", async () => {
    expect(await validationFailure(bundlePath)).toBe("");
  });

  it("refuses to clear an arbitrary caller-supplied build directory", async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "marketing-second-brain-a0-guard-"));
    temporaryDirectories.push(directory);
    const sentinelPath = path.join(directory, "must-survive.txt");
    await writeFile(sentinelPath, "preserve this unrelated directory", "utf8");
    const moduleUrl = pathToFileURL(builderPath).href;
    const script = `
      import { buildA0Measurement } from ${JSON.stringify(moduleUrl)};
      try {
        await buildA0Measurement({ directory: ${JSON.stringify(directory)} });
        console.log("UNEXPECTED_BUILD_SUCCESS");
      } catch (error) {
        console.log(error instanceof Error ? error.message : String(error));
      }
    `;
    const { stdout } = await execFile(process.execPath, ["--input-type=module", "--eval", script]);
    expect(stdout).toContain("Refusing to clear a directory outside the fixed A0 output");
    expect(await readFile(sentinelPath, "utf8")).toBe("preserve this unrelated directory");
  });

  it("rejects a false merge of click and landing-page visit", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "canonical_events.jsonl", (record) => {
      if (record.canonical_event_id !== "MC-A0-EVT-CLICK") return record;
      return {
        ...record,
        non_equivalent_to: (record.non_equivalent_to as string[]).filter(
          (id) => id !== "MC-A0-EVT-LANDING_PAGE_VISIT",
        ),
      };
    });
    expect(await validationFailure(directory)).toContain(
      "MC-A0-EVT-CLICK must preserve non-equivalence with MC-A0-EVT-LANDING_PAGE_VISIT.",
    );
  });

  it("rejects a source-rights violation", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) => {
      if (record.source_id !== "MC-A0-SRC-001") return record;
      return {
        ...record,
        permissions: {
          ...(record.permissions as Record<string, boolean>),
          create_embeddings: true,
        },
      };
    });
    expect(await validationFailure(directory)).toContain(
      "MC-A0-SRC-001 has non-reference-only permission create_embeddings.",
    );
  });

  it("rejects an UNKNOWN product/version status", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) => {
      if (record.source_id !== "MC-A0-SRC-002") return record;
      return { ...record, api_or_product_version: "UNKNOWN" };
    });
    expect(await validationFailure(directory)).toContain(
      "MC-A0-SRC-002 must not use UNKNOWN api_or_product_version.",
    );
  });

  it("rejects a wrong official update-date snapshot after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) => {
      if (record.source_id !== "MC-A0-SRC-002") return record;
      return { ...record, published_or_updated_at: "2026-08-13" };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A0-SRC-002 published_or_updated_at must be 2026-08-12.",
    );
  });

  it("rejects evidence without an exact locator", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "evidence.jsonl", (record) => {
      if (record.evidence_id !== "MC-A0-EVD-001") return record;
      return { ...record, exact_locator: "" };
    });
    expect(await validationFailure(directory)).toContain("MC-A0-EVD-001 lacks an exact locator.");
  });

  it("rejects the deletion source when its locator claims an unsupported section", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "sources.jsonl", (record) => {
      if (record.source_id !== "MC-A0-SRC-008") return record;
      return {
        ...record,
        exact_locator: "Sections: After request is created; Cancellation/Deletion; Consent Mode.",
      };
    });
    expect(await validationFailure(directory)).toContain(
      "MC-A0-SRC-008 must use deletion-workflow exact locators only.",
    );
  });

  it("rejects a missing current Google Ads upload eligibility qualification", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "qualifications.jsonl", (record) => {
      if (record.qualification_id !== "MC-A0-QLF-008") return record;
      return { ...record, claim_id: "MC-A0-CLM-009" };
    });
    expect(await validationFailure(directory)).toContain(
      "MC-A0-CLM-011 must retain its current upload eligibility qualification.",
    );
  });

  it("rejects an unsupported approved claim", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) => {
      if (record.claim_id !== "MC-A0-CLM-001") return record;
      return { ...record, review_status: "APPROVED" };
    });
    expect(await validationFailure(directory)).toContain("MC-A0-CLM-001 must not be APPROVED.");
  });

  it("rejects an event non-equivalence reference after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "canonical_events.jsonl", (record) => {
      if (record.canonical_event_id !== "MC-A0-EVT-CLICK") return record;
      return {
        ...record,
        non_equivalent_to: [...(record.non_equivalent_to as string[]), "MC-A0-EVT-NOT_REAL"],
      };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A0-EVT-CLICK references missing non-equivalent event MC-A0-EVT-NOT_REAL.",
    );
  });

  it("rejects an unknown official search result source after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "search_queries.jsonl", (record) => {
      if (record.query_id !== "MC-A0-QRY-001") return record;
      return { ...record, result_source_ids: ["MC-A0-SRC-NOT_REAL"] };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A0-QRY-001 references an unknown official result source.",
    );
  });

  it("rejects a self-contradicting claim after rehashing", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) => {
      if (record.claim_id !== "MC-A0-CLM-001") return record;
      return { ...record, contradicting_claim_ids: ["MC-A0-CLM-001"] };
    });
    await rehashManifest(directory);
    expect(await validationFailure(directory)).toContain(
      "MC-A0-CLM-001 must not contradict itself.",
    );
  });

  it("rejects a manifest count mismatch after canonical rehashing", async () => {
    const directory = await fixtureDirectory();
    await rehashManifest(directory);
    const manifestPath = path.join(directory, "subpack_manifest.json");
    const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
      counts: Record<string, number>;
    };
    manifest.counts.sources = 999;
    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    expect(await validationFailure(directory)).toContain(
      "Manifest count sources does not match actual dataset (999 !== 10).",
    );
  });

  it("rejects manifest drift after canonical artifact edits", async () => {
    const directory = await fixtureDirectory();
    await updateJsonl(directory, "claims.jsonl", (record) => {
      if (record.claim_id !== "MC-A0-CLM-002") return record;
      return { ...record, expected_metric: "MODIFIED_WITHOUT_MANIFEST_REHASH" };
    });
    expect(await validationFailure(directory)).toContain("Manifest drift for claims.jsonl.");
  });
});
