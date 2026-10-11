"use client";
import { useSearchParams } from "next/navigation";
import { ResearchObjectLink } from "../research-object-link";
import type { SourceReference } from "@/lib/research-studio/model";
import { sourceAddress } from "@/lib/research-studio/presentation";
import { researchTargetHref } from "@/lib/research-studio/navigation";
import { useStudio } from "./context";

export function SourceCard({
  source,
  inspect,
}: {
  source: SourceReference;
  inspect: (id: string) => void;
}) {
  const { item, workspace } = useStudio();
  const params = useSearchParams();
  if (!item) return null;
  const branch = params.get("branch") || workspace.preferences.selectedId;
  return (
    <ResearchObjectLink
      type="source"
      label={source.title}
      description={`${sourceAddress(source)} · ${source.type || "Type not specified"} · ${source.stage} · ${source.freshness || "Not checked"}`}
      variant="preview"
      href={researchTargetHref(
        { investigationId: item.id, view: "Sources", objectId: source.id },
        item.plan.branches.some((b) => b.id === branch) ? branch : undefined,
      )}
      onNavigate={(event) => {
        event.preventDefault();
        inspect(source.id);
      }}
      aria-label={`Inspect source ${source.title}`}
    />
  );
}
