import { Suspense } from "react";
import { DeliveryWorkspace } from "@/components/operator/delivery/workspace";
import { loadDeliveryWorkspace } from "@/lib/delivery/service";
import { mutateDelivery, mutateMarketingExecution } from "./actions";
export const metadata = { title: "Execution" };
export default async function Page({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const initial = await loadDeliveryWorkspace(businessId);
  return (
    <Suspense>
      <DeliveryWorkspace
        initial={initial}
        save={mutateDelivery.bind(null, businessId)}
        saveExecution={mutateMarketingExecution.bind(null, businessId)}
      />
    </Suspense>
  );
}
