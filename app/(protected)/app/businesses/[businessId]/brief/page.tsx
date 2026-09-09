import { BusinessBrief } from "@/components/operator/business/business-brief";
import { loadBusinessBrief } from "@/lib/operator/business-service";
import { confirmProductFactAction, reviewProductCandidateAction } from "./actions";

export const metadata = { title: "Business brief" };

export default async function BusinessBriefPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ candidate?: string }>;
}) {
  const [{ businessId }, search] = await Promise.all([params, searchParams]);
  const model = await loadBusinessBrief(businessId);
  return (
    <BusinessBrief
      model={model}
      base={`/app/businesses/${businessId}`}
      candidateId={search.candidate}
      reviewAction={reviewProductCandidateAction}
      confirmFactAction={confirmProductFactAction}
    />
  );
}
