import { Suspense } from "react";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { ResearchWorkspace } from "@/components/operator/research/workspace";
import { researchSample } from "@/lib/research/sample";
import { researchEngineSample } from "@/lib/research-engine/sample";
export const metadata = { title: "Opportunity analysis", robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ candidateId: string }> }) {
  const { candidateId } = await params;
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <Suspense>
        <ResearchWorkspace
          initial={researchSample()}
          engine={researchEngineSample()}
          detailCandidateId={candidateId}
        />
      </Suspense>
    </WorkspaceShell>
  );
}
