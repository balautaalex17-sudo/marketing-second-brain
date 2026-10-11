import { Suspense } from "react";
import { IntelligenceWorkspace } from "@/components/operator/intelligence/workspace";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { intelligenceSample } from "@/lib/operator/intelligence-sample";
import { researchSample } from "@/lib/research/sample";
import { enrichResearchContext } from "@/lib/research/model";
import { redirect } from "next/navigation";

export const metadata = { title: "Intelligence preview", robots: { index: false, follow: false } };
export default async function IntelligencePreview({
  searchParams,
}: {
  searchParams: Promise<{
    section?: string;
    selected?: string;
    view?: string;
    q?: string;
    cycle?: string;
  }>;
}) {
  const search = await searchParams;
  if (!search.section && !search.selected && !search.view && !search.q)
    redirect(
      `/preview/research?tab=research${search.cycle ? `&cycle=${encodeURIComponent(search.cycle)}` : ""}`,
    );
  if (search.section === "results")
    redirect(
      `/preview/delivery?tab=review${search.selected ? `&selected=${encodeURIComponent(search.selected)}` : ""}`,
    );
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <Suspense fallback={<p>Loading intelligence workspace…</p>}>
        <IntelligenceWorkspace
          initialModel={enrichResearchContext(intelligenceSample, researchSample().state)}
        />
      </Suspense>
    </WorkspaceShell>
  );
}
