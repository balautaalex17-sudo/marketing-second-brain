import fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { SpreadsheetFile, Workbook } from "@oai/artifact-tool";

const root = process.env.MARKETING_CORE_PROJECT_ROOT
  ? path.resolve(process.env.MARKETING_CORE_PROJECT_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dataDirectory = path.join(root, "data", "marketing-core-v0.1");
const artifactPath = path.join(
  root,
  "artifacts",
  "Marketing_Core_Manual_Ingestion_Template_v0.1_candidate.xlsx",
);
const previewDirectory = path.join(root, "artifacts", "phase3-workbook-previews");

const sheets = [
  ["Research_Briefs", "research_briefs.jsonl"],
  ["Search_Queries", "search_queries.jsonl"],
  ["Sources", "sources.jsonl"],
  ["Source_Notes", "source_notes.jsonl"],
  ["Claims", "claims.jsonl"],
  ["Evidence", "evidence.jsonl"],
  ["Relationships", "claim_relationships.jsonl"],
  ["Cases", "cases.jsonl"],
  ["Playbooks", "playbooks.jsonl"],
  ["Anti_Playbooks", "anti_playbooks.jsonl"],
  ["Expert_Reviews", "expert_reviews.jsonl"],
  ["Challenge_Queue", "challenge_queue.jsonl"],
  ["Eval_Scenarios", "evaluation_scenarios.jsonl"],
  ["Retrieval_Tests", "retrieval_tests.jsonl"],
];

const colors = {
  navy: "#16324F",
  blue: "#1D5D8F",
  paleBlue: "#EAF2F8",
  paleYellow: "#FFF8DC",
  paleRed: "#FDECEC",
  border: "#C9D6E2",
  text: "#1C2833",
  white: "#FFFFFF",
};

const columnName = (index) => {
  let name = "";
  for (let value = index + 1; value > 0; value = Math.floor((value - 1) / 26)) {
    name = String.fromCharCode(((value - 1) % 26) + 65) + name;
  }
  return name;
};

const isDateField = (key) => /(?:_at|_date|_from|_until)$/.test(key);

function flattenValue(value, key) {
  if (value === null || value === undefined) return null;
  if (isDateField(key) && typeof value === "string" && !Number.isNaN(Date.parse(value)))
    return new Date(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}

async function readJsonl(fileName) {
  const content = await fs.readFile(path.join(dataDirectory, fileName), "utf8");
  return content
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

function rowsToMatrix(rows) {
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return { headers, values: rows.map((row) => headers.map((key) => flattenValue(row[key], key))) };
}

function applyHeaderStyle(range) {
  range.format = {
    fill: colors.navy,
    font: { bold: true, color: colors.white },
    horizontalAlignment: "center",
    verticalAlignment: "center",
    wrapText: true,
    borders: { preset: "outside", style: "medium", color: colors.navy },
  };
  range.format.rowHeight = 32;
}

function applyBodyStyle(range) {
  range.format = {
    font: { color: colors.text },
    verticalAlignment: "top",
    wrapText: true,
    borders: { preset: "inside", style: "thin", color: colors.border },
  };
}

function setColumnWidths(sheet, headers, rowCount) {
  headers.forEach((header, index) => {
    const column = columnName(index);
    const range = sheet.getRange(`${column}1:${column}${Math.max(rowCount + 1, 2)}`);
    const normalized = header.toLowerCase();
    range.format.columnWidth = normalized.includes("url")
      ? 42
      : normalized.includes("statement") ||
          normalized.includes("note") ||
          normalized.includes("description")
        ? 34
        : normalized.includes("permissions") ||
            normalized.includes("applicability") ||
            normalized.includes("conditions")
          ? 36
          : 18;
    if (isDateField(header)) range.format.numberFormat = "yyyy-mm-dd";
  });
}

function addTableSheet(workbook, name, rows) {
  const sheet = workbook.worksheets.add(name);
  sheet.showGridLines = false;
  const { headers, values } = rowsToMatrix(rows);
  if (headers.length === 0) {
    headers.push(
      "review_id",
      "entity_type",
      "entity_id",
      "expert_name",
      "specialty",
      "review_decision",
      "review_date",
      "follow_up_required",
    );
  }
  const lastColumn = columnName(headers.length - 1);
  sheet.getRange(`A1:${lastColumn}1`).values = [headers];
  applyHeaderStyle(sheet.getRange(`A1:${lastColumn}1`));
  if (values.length > 0) {
    sheet.getRange(`A2:${lastColumn}${values.length + 1}`).values = values;
    applyBodyStyle(sheet.getRange(`A2:${lastColumn}${values.length + 1}`));
    sheet.tables.add(
      `A1:${lastColumn}${values.length + 1}`,
      true,
      `${name.replaceAll("_", "")}Table`,
    );
  }
  setColumnWidths(sheet, headers, values.length);
  sheet.freezePanes.freezeRows(1);
  if (headers.includes("review_status")) {
    const column = columnName(headers.indexOf("review_status"));
    sheet.getRange(`${column}2:${column}${Math.max(values.length + 1, 2)}`).dataValidation = {
      rule: {
        type: "list",
        values: ["DRAFT", "IN_REVIEW", "NEEDS_EXPERT_REVIEW", "APPROVED", "REJECTED"],
      },
    };
  }
  return sheet;
}

async function main() {
  const workbook = Workbook.create();
  const data = Object.fromEntries(
    await Promise.all(sheets.map(async ([name, file]) => [name, await readJsonl(file)])),
  );
  const release = JSON.parse(
    await fs.readFile(path.join(dataDirectory, "core_release.json"), "utf8"),
  );
  const start = workbook.worksheets.add("START_HERE");
  start.showGridLines = false;
  start.mergeCells("A1:H1");
  start.getRange("A1").values = [["Marketing Core v0.1 Candidate | Manual Ingestion Template"]];
  start.getRange("A1:H1").format = {
    fill: colors.navy,
    font: { bold: true, color: colors.white, size: 16 },
    horizontalAlignment: "left",
    verticalAlignment: "center",
  };
  start.getRange("A1:H1").format.rowHeight = 32;
  start.mergeCells("A2:H2");
  start.getRange("A2").values = [
    [
      "Use stable IDs unchanged. This is an offline, rights-aware candidate; it is not authorized for database import or release.",
    ],
  ];
  start.getRange("A2:H2").format = {
    fill: colors.paleYellow,
    font: { color: colors.text, italic: true },
    wrapText: true,
    verticalAlignment: "center",
  };
  start.getRange("A2:H2").format.rowHeight = 34;
  start.getRange("A4:B8").values = [
    ["Candidate property", "Recorded value"],
    ["Core version", release.version],
    ["Release state", release.release_state],
    ["Frozen at", new Date(release.frozen_at)],
    ["Content hash", release.content_hash],
  ];
  applyHeaderStyle(start.getRange("A4:B4"));
  applyBodyStyle(start.getRange("A5:B8"));
  start.getRange("B7").format.numberFormat = "yyyy-mm-dd";
  start.getRange("A10:H10").values = [["Safety boundary"]];
  applyHeaderStyle(start.getRange("A10:H10"));
  start.getRange("A11:H16").merge(true);
  start.getRange("A11:A16").values = [
    [
      "Sources are REFERENCE_ONLY unless separately licensed. Metadata and original notes may be stored; excerpts, full text, embeddings, fine-tuning, redistribution, and commercial source reuse remain off.",
    ],
    [
      "No external expert, human rights/legal reviewer, or release owner has approved this candidate.",
    ],
    [
      "Generic baseline, structured-core evaluation, and live Context Builder/database retrieval are NOT EXECUTED.",
    ],
    ["Lane J is DATA_REQUIRED. Do not invent customer data, economics, or performance outcomes."],
    [
      "A source-description claim can be SOURCE_SUPPORTED. A procedure inferred only from title/heading context is UNVERIFIED and model-derived; context evidence is not source support. Candidate qualifications are unsourced model-derived rows.",
    ],
    [
      "Hosted Phase 3 rights migrations are applied. Parent ran the full 10-assertion pgTAP body through a rollback-only result-capture wrapper: 10 ok, 0 not ok, no failures. All eight authenticated column grants, trigger-function non-callability, and an empty corpus were confirmed; local Docker parity remains pending. Runtime expiry denial is not wired to reuse pipelines and cleanup/revalidation remains required.",
    ],
  ];
  start.getRange("A11:H16").format = {
    fill: colors.paleBlue,
    font: { color: colors.text },
    wrapText: true,
    verticalAlignment: "center",
    borders: { preset: "all", style: "thin", color: colors.border },
  };
  start.getRange("A11:H16").format.rowHeight = 36;
  start.getRange("A1:H16").format.columnWidth = 18;
  start.getRange("A1:A16").format.columnWidth = 28;
  start.getRange("B1:B16").format.columnWidth = 36;

  for (const [name] of sheets) addTableSheet(workbook, name, data[name]);
  addTableSheet(workbook, "Core_Releases", [
    {
      core_id: release.core_id,
      version: release.version,
      release_state: release.release_state,
      frozen_at: release.frozen_at,
      content_hash_algorithm: release.content_hash_algorithm,
      content_hash: release.content_hash,
      manifest_files: release.imports.length,
      manifest_record_total: release.imports.reduce((total, item) => total + item.records, 0),
      manifest_location: "data/marketing-core-v0.1/core_release.json (complete hashes)",
      counts: JSON.stringify(release.counts),
      rollback_target: release.rollback.target,
      rollback_procedure: release.rollback.procedure,
      blockers: release.blockers.join("\n"),
      independent_passes: release.independent_passes,
    },
  ]);

  const checklist = workbook.worksheets.add("Checklist");
  checklist.showGridLines = false;
  checklist.getRange("A1:D1").values = [
    ["Release checklist", "Actual", "Candidate target", "Status"],
  ];
  applyHeaderStyle(checklist.getRange("A1:D1"));
  checklist.getRange("A2:D21").values = [
    ["Registered sources", null, 50],
    ["Candidate claims", null, 100],
    ["Source-supported claims", null, 63],
    ["Model-derived hypotheses", null, 63],
    ["Approved claims", null, 100],
    ["Evidence links", null, 100],
    ["Evidence locator completeness", null, 1],
    ["Source-supported-claim exact-locator coverage (formula proxy)", null, 1],
    ["All-claim source-support coverage", null, 1],
    ["Candidate qualification rows", null, 22],
    ["Sourced qualification rows", null, 0],
    ["Playbooks", null, 10],
    ["Anti-playbooks", null, 10],
    ["Structured case records", null, 10],
    ["Held-out scenarios", null, 50],
    ["Retrieval tests", null, 1],
    ["Rights completeness", null, 1],
    ["High-impact challenge queue coverage", null, 1],
    ["Completed challenge-search coverage", null, 1],
    [
      "Release blockers and formula authority",
      "Human/expert/legal/owner/evaluation/live-test blockers remain. Formulas count recorded fields only; deterministic validation and human review decide semantic sourcing.",
      "0",
      "BLOCKED",
    ],
  ];
  checklist.getRange("B2:B20").formulas = [
    ["=COUNTA('Sources'!A2:A500)"],
    ["=COUNTA('Claims'!A2:A500)"],
    ["=COUNTIF('Claims'!G2:G500,\"SOURCE_SUPPORTED\")"],
    ["=COUNTIF('Claims'!G2:G500,\"UNVERIFIED\")"],
    ["=COUNTIF('Claims'!V2:V500,\"APPROVED\")"],
    ["=COUNTA('Evidence'!A2:A500)"],
    ["=IFERROR(COUNTIF('Evidence'!I2:I500,\"<>\")/COUNTA('Evidence'!A2:A500),0)"],
    [
      "=IFERROR(COUNTIFS('Evidence'!E2:E500,\"SUPPORTS\",'Evidence'!F2:F500,\"SOURCE_SUPPORTED\",'Evidence'!G2:G500,\"SOURCE_SUPPORT\",'Evidence'!I2:I500,\"<>\")/COUNTIF('Claims'!G2:G500,\"SOURCE_SUPPORTED\"),0)",
    ],
    ["=IFERROR(COUNTIF('Claims'!G2:G500,\"SOURCE_SUPPORTED\")/COUNTA('Claims'!A2:A500),0)"],
    [
      "=COUNTIFS('Relationships'!D2:D500,\"QUALIFIES\",'Relationships'!E2:E500,\"UNSOURCED_MODEL_DERIVED\")",
    ],
    ["=COUNTIF('Relationships'!E2:E500,\"SOURCE_SUPPORTED\")"],
    ["=COUNTA('Playbooks'!A2:A500)"],
    ["=COUNTA('Anti_Playbooks'!A2:A500)"],
    ["=COUNTA('Cases'!A2:A500)"],
    ["=COUNTA('Eval_Scenarios'!A2:A500)"],
    ["=COUNTA('Retrieval_Tests'!A2:A500)"],
    [
      "=IFERROR(COUNTIFS('Sources'!A2:A500,\"<>\",'Sources'!I2:I500,\"<>\",'Sources'!J2:J500,\"<>\")/COUNTA('Sources'!A2:A500),0)",
    ],
    ["=IFERROR(COUNTA('Challenge_Queue'!A2:A500)/COUNTIF('Claims'!L2:L500,\"TRUE\"),0)"],
    [
      "=IFERROR(COUNTIF('Challenge_Queue'!J2:J500,\"COMPLETED_WITH_TRACEABLE_QUERY_EVIDENCE\")/COUNTIF('Claims'!L2:L500,\"TRUE\"),0)",
    ],
  ];
  checklist.getRange("D2:D20").formulas = [['=IF(B2>=C2,"MET","GAP")']];
  checklist.getRange("D2:D20").fillDown();
  applyBodyStyle(checklist.getRange("A2:D21"));
  checklist.getRange("A21:D21").format = {
    fill: colors.paleRed,
    font: { bold: true, color: colors.text },
    wrapText: true,
    borders: { preset: "all", style: "thin", color: colors.border },
  };
  checklist.getRange("B8:C10").format.numberFormat = "0%";
  checklist.getRange("B18:C20").format.numberFormat = "0%";
  checklist.getRange("A1:A21").format.columnWidth = 50;
  checklist.getRange("B1:B21").format.columnWidth = 56;
  checklist.getRange("C1:C21").format.columnWidth = 18;
  checklist.getRange("D1:D21").format.columnWidth = 14;
  checklist.freezePanes.freezeRows(1);
  checklist.getRange("D2:D21").dataValidation = {
    rule: { type: "list", values: ["MET", "GAP", "BLOCKED"] },
  };
  checklist.getRange("D2:D21").conditionalFormats.add("containsText", {
    text: "MET",
    format: { fill: "#DCFCE7", font: { color: "#166534" } },
  });
  checklist.getRange("D2:D21").conditionalFormats.add("containsText", {
    text: "GAP",
    format: { fill: "#FEF3C7", font: { color: "#92400E" } },
  });
  checklist.getRange("D2:D21").conditionalFormats.add("containsText", {
    text: "BLOCKED",
    format: { fill: "#FEE2E2", font: { color: "#991B1B" } },
  });

  await fs.mkdir(path.dirname(artifactPath), { recursive: true });
  await fs.mkdir(previewDirectory, { recursive: true });
  const summary = await workbook.inspect({
    kind: "workbook,sheet,table",
    maxChars: 6000,
    tableMaxRows: 3,
    tableMaxCols: 8,
  });
  console.log(summary.ndjson);
  const formulaErrors = await workbook.inspect({
    kind: "match",
    searchTerm: "#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A",
    options: { useRegex: true, maxResults: 100 },
    summary: "formula error scan",
  });
  console.log(formulaErrors.ndjson);
  for (const sheet of [
    "START_HERE",
    ...sheets.map(([name]) => name),
    "Core_Releases",
    "Checklist",
  ]) {
    const rendered = await workbook.render({
      sheetName: sheet,
      autoCrop: "all",
      scale: 1,
      format: "png",
    });
    await fs.writeFile(
      path.join(previewDirectory, `${sheet}.png`),
      new Uint8Array(await rendered.arrayBuffer()),
    );
  }
  const output = await SpreadsheetFile.exportXlsx(workbook);
  await output.save(artifactPath);
  console.log(`Workbook written: ${artifactPath}`);
}

await main();
