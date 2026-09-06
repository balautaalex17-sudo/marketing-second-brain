import { Suspense } from "react";
import { DemoExperiments } from "@/components/operator/decisions/experiments";
export default function DemoExperimentsPage() {
  return (
    <Suspense>
      <DemoExperiments />
    </Suspense>
  );
}
