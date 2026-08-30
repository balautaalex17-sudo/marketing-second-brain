import { createHash } from "node:crypto";

function normalizeCanonicalValue(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new Error("Canonical JSON cannot contain non-finite numbers.");
    return value;
  }
  if (value === undefined) return undefined;
  if (Array.isArray(value)) {
    return value.map((item) => normalizeCanonicalValue(item, seen) ?? null);
  }
  if (typeof value !== "object") {
    throw new Error(`Canonical JSON cannot contain ${typeof value} values.`);
  }
  if (seen.has(value)) throw new Error("Canonical JSON cannot contain cycles.");
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    throw new Error("Canonical JSON accepts plain objects only.");
  }

  seen.add(value);
  const record = value as Readonly<Record<string, unknown>>;
  const normalized: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort((left, right) => left.localeCompare(right))) {
    const next = normalizeCanonicalValue(record[key], seen);
    if (next !== undefined) normalized[key] = next;
  }
  seen.delete(value);
  return normalized;
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalizeCanonicalValue(value, new WeakSet()));
}

export function sha256Canonical(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

function comparePostgresJsonbKeys(left: string, right: string): number {
  const leftBytes = Buffer.from(left, "utf8");
  const rightBytes = Buffer.from(right, "utf8");
  if (leftBytes.length !== rightBytes.length) return leftBytes.length - rightBytes.length;
  return Buffer.compare(leftBytes, rightBytes);
}

/**
 * M1 hashes `jsonb::text` in PostgreSQL. JSONB orders object keys by UTF-8 byte
 * length and then by bytes, and emits a space after separators. The snapshot
 * body contains only plain JSON values, so this reproduces that exact boundary.
 */
export function postgresJsonbText(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new Error("PostgreSQL JSONB cannot contain non-finite numbers.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(postgresJsonbText).join(", ")}]`;
  if (!value || typeof value !== "object") {
    throw new Error(`PostgreSQL JSONB cannot contain ${typeof value} values.`);
  }
  const record = value as Readonly<Record<string, unknown>>;
  const entries = Object.keys(record)
    .filter((key) => record[key] !== undefined)
    .sort(comparePostgresJsonbKeys)
    .map((key) => `${JSON.stringify(key)}: ${postgresJsonbText(record[key])}`);
  return `{${entries.join(", ")}}`;
}

export function sha256PostgresJsonb(value: unknown): string {
  return createHash("sha256").update(postgresJsonbText(value), "utf8").digest("hex");
}

export function deepFreeze<T>(value: T): Readonly<T> {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value as Readonly<Record<string, unknown>>)) deepFreeze(child);
  return Object.freeze(value);
}

export function stableUnique(values: readonly string[]): readonly string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}
