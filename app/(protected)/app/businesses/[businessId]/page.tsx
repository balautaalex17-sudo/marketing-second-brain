import { Suspense } from "react";
import { Overview } from "@/components/operator/overview";
import { loadBusinessOverview } from "@/lib/operator/overview-service";
export const metadata = { title: "Overview" };
export default async function BusinessPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const model = await loadBusinessOverview(businessId);
  return (
    <Suspense>
      <Overview model={model} base={`/app/businesses/${businessId}`} />
    </Suspense>
  );
}
