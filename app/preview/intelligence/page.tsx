import { Suspense } from "react";
import { IntelligenceWorkspace } from "@/components/operator/intelligence/workspace";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { intelligenceSample } from "@/lib/operator/intelligence-sample";
import { researchSample } from "@/lib/research/sample";
import { enrichResearchContext } from "@/lib/research/model";

export const metadata = { title: "Intelligence preview", robots: { index: false, follow: false } };
export default function IntelligencePreview() {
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
