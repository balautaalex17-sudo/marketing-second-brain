import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const benchmarkRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const repositoryRoot = path.resolve(benchmarkRoot, "..", "..");

export async function readText(filePath) {
  return (await readFile(filePath, "utf8")).replace(/^\uFEFF/, "");
}

export async function readJson(filePath) {
  return JSON.parse(await readText(filePath));
}

export async function readJsonl(filePath) {
  const text = await readText(filePath);
  if (!text.trim()) return [];
  return text
    .trim()
    .split(/\r?\n/u)
    .filter(Boolean)
    .map((line, index) => {
      try {
        return JSON.parse(line);
      } catch (error) {
        throw new Error(`Invalid JSONL at ${filePath}:${index + 1}: ${error.message}`);
      }
    });
}

export async function writeJson(filePath, value) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function writeJsonl(filePath, values) {
  await mkdir(path.dirname(filePath), { recursive: true });
  const body = values.map((value) => JSON.stringify(value)).join("\n");
  await writeFile(filePath, body ? `${body}\n` : "", "utf8");
}

export function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

export function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

export function computeBenchmarkRunId(runIdentity) {
  return sha256(stableJson(runIdentity)).slice(0, 16);
}

export async function fileSha256(filePath) {
  return sha256(await readFile(filePath));
}

export function estimateTokens(value) {
  if (Array.isArray(value) && value.length === 0) return 0;
  return Math.ceil(JSON.stringify(value).length / 4);
}

const stopWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "can",
  "did",
  "do",
  "does",
  "for",
  "from",
  "how",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "should",
  "that",
  "the",
  "this",
  "to",
  "was",
  "what",
  "when",
  "which",
  "while",
  "with",
]);

export function tokenize(value) {
  return [
    ...new Set(
      String(value)
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[^a-z0-9]+/gu, " ")
        .trim()
        .split(/\s+/u)
        .filter((token) => token.length > 1 && !stopWords.has(token)),
    ),
  ];
}

export function lexicalScore(query, document) {
  const queryTokens = tokenize(query);
  if (!queryTokens.length) return 0;
  const documentTokens = new Set(tokenize(document));
  let matches = 0;
  for (const token of queryTokens) if (documentTokens.has(token)) matches += 1;
  return matches / Math.sqrt(queryTokens.length * Math.max(1, documentTokens.size));
}

export function mean(values) {
  const numeric = values.filter((value) => Number.isFinite(value));
  if (!numeric.length) return null;
  return numeric.reduce((sum, value) => sum + value, 0) / numeric.length;
}
