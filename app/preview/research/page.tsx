import { Suspense } from "react";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { ResearchWorkspace } from "@/components/operator/research/workspace";
import { researchSample } from "@/lib/research/sample";
import { researchEngineSample } from "@/lib/research-engine/sample";
import { redirect } from "next/navigation";
import { overviewHref } from "@/lib/research-studio/navigation";
export const metadata = { title: "Research preview", robots: { index: false, follow: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (
    (!params.tab ||
      params.tab === "research" ||
      params.tab === "market" ||
      params.tab === "customers" ||
      params.tab === "competitors") &&
    params.legacy !== "1"
  ) {
    redirect(overviewHref(params));
  }
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <Suspense>
        <ResearchWorkspace initial={researchSample()} engine={researchEngineSample()} />
      </Suspense>
    </WorkspaceShell>
  );
}
