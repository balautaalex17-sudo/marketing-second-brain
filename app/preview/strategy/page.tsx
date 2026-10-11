import { Suspense } from "react";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { StrategyWorkspace } from "@/components/operator/strategy/workspace";
import { researchSample } from "@/lib/research/sample";
export const metadata = { title: "Strategy preview", robots: { index: false, follow: false } };
export default function Page() {
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <Suspense>
        <StrategyWorkspace initial={researchSample()} />
      </Suspense>
    </WorkspaceShell>
  );
}
