import { Suspense } from "react";
import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { DeliveryWorkspace } from "@/components/operator/delivery/workspace";
import { deliverySample } from "@/lib/delivery/sample";
export const metadata = {
  title: "Execution & learning preview",
  robots: { index: false, follow: false },
};
export default function Page() {
  return (
    <WorkspaceShell businesses={[]} tenantName="Nexas Work" demo>
      <Suspense>
        <DeliveryWorkspace initial={deliverySample()} />
      </Suspense>
    </WorkspaceShell>
  );
}
