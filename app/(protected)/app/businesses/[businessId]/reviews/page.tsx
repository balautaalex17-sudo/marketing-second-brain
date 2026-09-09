import { Reviews } from "@/components/operator/business/reviews";
import { loadReviewInbox } from "@/lib/operator/business-service";

export const metadata = { title: "Review inbox" };

export default async function ReviewsPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  return (
    <Reviews model={await loadReviewInbox(businessId)} base={`/app/businesses/${businessId}`} />
  );
}
