import type { ResolvedCitation, SourceReference } from "./types";

export interface CitationSourceRow {
  readonly id: string;
  readonly source_id: string;
  readonly version_label: string;
  readonly retrieved_at: string | null;
  readonly source: {
    readonly title: string;
    readonly canonical_url: string | null;
    readonly attribution: string | null;
    readonly rights_status: ResolvedCitation["rightsStatus"];
  } | null;
}

export interface CitationSourceOnlyRow {
  readonly id: string;
  readonly title: string;
  readonly canonical_url: string | null;
  readonly attribution: string | null;
  readonly rights_status: ResolvedCitation["rightsStatus"];
}

export function parseSourceReferences(value: unknown): readonly SourceReference[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((reference) => {
    if (!reference || typeof reference !== "object") return [];
    const sourceId = (reference as Record<string, unknown>).sourceId;
    const sourceVersionId = (reference as Record<string, unknown>).sourceVersionId;
    if (typeof sourceId !== "string" && typeof sourceVersionId !== "string") return [];
    const relationship = (reference as Record<string, unknown>).relationship;
    const quality = (reference as Record<string, unknown>).quality;
    return [
      {
        ...(typeof sourceId === "string" ? { sourceId } : {}),
        ...(typeof sourceVersionId === "string" ? { sourceVersionId } : {}),
        ...(typeof relationship === "string"
          ? { relationship: relationship as SourceReference["relationship"] }
          : {}),
        ...(typeof quality === "string" ? { quality: quality as SourceReference["quality"] } : {}),
      },
    ];
  });
}

export function resolveCitations(
  references: readonly SourceReference[],
  versions: readonly CitationSourceRow[],
  sources: readonly CitationSourceOnlyRow[] = [],
): readonly ResolvedCitation[] {
  const byVersionId = new Map(versions.map((version) => [version.id, version]));
  const bySourceId = new Map(sources.map((source) => [source.id, source]));
  const resolved = new Map<string, ResolvedCitation>();
  for (const reference of references) {
    const version = reference.sourceVersionId
      ? byVersionId.get(reference.sourceVersionId)
      : undefined;
    const source =
      version?.source ?? (reference.sourceId ? bySourceId.get(reference.sourceId) : undefined);
    const sourceId = version?.source_id ?? reference.sourceId;
    if (!source || !sourceId) continue;
    const citationKey = reference.sourceVersionId ?? sourceId;
    resolved.set(citationKey, {
      ...reference,
      sourceId,
      title: source.title,
      canonicalUrl: source.canonical_url,
      attribution: source.attribution,
      rightsStatus: source.rights_status,
      versionLabel: version?.version_label ?? null,
      retrievedAt: version?.retrieved_at ?? null,
    });
  }
  return [...resolved.values()].sort((left, right) =>
    (left.sourceVersionId ?? left.sourceId).localeCompare(right.sourceVersionId ?? right.sourceId),
  );
}
