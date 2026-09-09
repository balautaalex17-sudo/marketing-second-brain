import { Suspense } from "react";
import { DemoExecutionWorkspace } from "@/components/operator/execution/workspace";
export const metadata = { title: "Execution" };
export default function Page() {
  return (
    <Suspense>
      <DemoExecutionWorkspace />
    </Suspense>
  );
}
