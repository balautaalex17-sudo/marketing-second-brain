import { Suspense } from "react";
import { DemoActivity } from "@/components/operator/demo-operations";
export default function DemoActivityPage() {
  return (
    <Suspense>
      <DemoActivity />
    </Suspense>
  );
}
