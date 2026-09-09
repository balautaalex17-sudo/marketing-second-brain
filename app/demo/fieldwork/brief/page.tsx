import { Suspense } from "react";
import { BusinessWorkspace } from "@/components/operator/business/business-workspace";
export const metadata = { title: "Business" };
export default function DemoBriefPage() {
  return (
    <Suspense>
      <BusinessWorkspace />
    </Suspense>
  );
}
