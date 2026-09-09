import { WorkspaceShell } from "@/components/operator/workspace-shell";

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceShell
      businesses={[
        { id: "fieldwork", name: "Fieldwork", description: "Synthetic desk-kit business" },
      ]}
      tenantName="Fieldwork · synthetic"
      demo
    >
      {children}
    </WorkspaceShell>
  );
}
