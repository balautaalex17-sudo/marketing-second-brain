import { Suspense } from "react";
import { DemoCanary } from "@/components/operator/demo-operations";
export default function DemoCanaryPage() {
  return (
    <Suspense>
      <DemoCanary />
    </Suspense>
  );
}
