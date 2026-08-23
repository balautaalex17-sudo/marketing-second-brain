import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "data", "marketing-core-v0.3-candidate", "canonical_nodes.jsonl");
const limit = Number.parseInt(process.argv[2] ?? "30", 10);
const stopWords = new Set([
  "about",
  "after",
  "against",
  "before",
  "between",
  "could",
  "from",
  "into",
  "must",
  "should",
  "that",
  "their",
  "these",
  "this",
  "through",
  "under",
  "when",
  "where",
  "which",
  "with",
  "without",
]);

const tokens = (value) =>
  new Set(
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(" ")
      .filter((token) => token.length > 3 && !stopWords.has(token)),
  );

const jaccard = (left, right) => {
  const intersection = [...left].filter((token) => right.has(token)).length;
  const union = new Set([...left, ...right]).size;
  return union === 0 ? 0 : intersection / union;
};

const rows = (await readFile(source, "utf8"))
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line))
  .map((row) => ({ ...row, tokenSet: tokens(row.statement) }));
const candidates = [];
for (let left = 0; left < rows.length; left += 1) {
  for (let right = left + 1; right < rows.length; right += 1) {
    const a = rows[left];
    const b = rows[right];
    const laneA = a.original_records[0].lane;
    const laneB = b.original_records[0].lane;
    if (laneA === laneB) continue;
    const score = jaccard(a.tokenSet, b.tokenSet);
    if (score < 0.18) continue;
    candidates.push({
      score: Number(score.toFixed(4)),
      record_a: a.original_records[0].record_id,
      lane_a: laneA,
      type_a: a.knowledge_type,
      statement_a: a.statement,
      record_b: b.original_records[0].record_id,
      lane_b: laneB,
      type_b: b.knowledge_type,
      statement_b: b.statement,
    });
  }
}

candidates
  .sort(
    (a, b) =>
      b.score - a.score ||
      a.record_a.localeCompare(b.record_a) ||
      a.record_b.localeCompare(b.record_b),
  )
  .slice(0, limit)
  .forEach((row) => console.log(JSON.stringify(row)));
