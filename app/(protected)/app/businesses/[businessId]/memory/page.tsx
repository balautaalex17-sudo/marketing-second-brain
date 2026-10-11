import { KnowledgeHub } from "@/components/operator/knowledge/knowledge-hub";
import { loadKnowledgeHub } from "@/lib/operator/knowledge-service";
import { reviewProductCandidateAction, confirmProductFactAction } from "../brief/actions";
import LegacyMemory from "./legacy-memory";
import Link from "next/link";
import { IntelligenceWorkspace } from "@/components/operator/intelligence/workspace";
import { connectedIntelligence } from "@/lib/operator/intelligence";
import { loadResearchKnowledge } from "@/lib/strategy/service";
import { redirect } from "next/navigation";

export const metadata = { title: "Workspace" };
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{
    view?: string;
    task?: string;
    query?: string;
    draftLabel?: string;
    section?: string;
    selected?: string;
    legacy?: string;
    agent?: string;
    record?: string;
    type?: string;
    tab?: string;
    run?: string;
    candidate?: string;
    evidence?: string;
    q?: string;
    cycle?: string;
  }>;
}) {
  const { businessId } = await params;
  const search = await searchParams;
  if (search.section === "results")
    redirect(
      `/app/businesses/${businessId}/delivery?tab=review${search.selected ? `&selected=${encodeURIComponent(search.selected)}` : ""}`,
    );
  const model = await loadKnowledgeHub(businessId);
  if (search.view === "manage" || search.task)
    return (
      <KnowledgeHub
        model={model}
        mode="manage"
        reviewAction={reviewProductCandidateAction}
        confirmFactAction={confirmProductFactAction}
      >
        <p>
          <Link href={`/app/businesses/${businessId}/memory?section=knowledge`}>
            ← Back to knowledge hub
          </Link>
        </p>
        <LegacyMemory params={params} searchParams={searchParams} />
      </KnowledgeHub>
    );
  if (
    !search.legacy &&
    !search.agent &&
    !search.record &&
    !search.type &&
    !search.tab &&
    !search.run &&
    !search.candidate &&
    !search.evidence &&
    (!search.q || !!search.section)
  ) {
    if (!search.section && !search.selected && !search.view && !search.query && !search.draftLabel)
      redirect(
        `/app/businesses/${businessId}/research?tab=research${search.cycle ? `&cycle=${encodeURIComponent(search.cycle)}` : ""}`,
      );
    return (
      <IntelligenceWorkspace
        initialModel={await loadResearchKnowledge(connectedIntelligence(model))}
      />
    );
  }
  return (
    <KnowledgeHub
      model={model}
      reviewAction={reviewProductCandidateAction}
      confirmFactAction={confirmProductFactAction}
    />
  );
}
