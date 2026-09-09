import { Suspense } from "react";
import { BrainWorkspace } from "@/components/operator/brain-workspace";

export const metadata = { title: "Brain" };

export default function DemoBrainPage() {
  return (
    <Suspense>
      <BrainWorkspace />
    </Suspense>
  );
}
