import { Suspense } from "react";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { ResearchWorkspace } from "@/components/operator/research/workspace";
import { researchSample } from "@/lib/research/sample";
export const metadata = { title: "Research preview", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <Suspense>
        <ResearchWorkspace initial={researchSample()} />
      </Suspense>
    </WorkspaceShell>
  );
}
