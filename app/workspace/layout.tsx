import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { getPublicEnv } from "@/lib/validation/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  let connectionAvailable = false;
  try {
    getPublicEnv();
    connectionAvailable = true;
  } catch {
    // An unconfigured preview must not offer a sign-in flow that cannot work.
  }
  if (connectionAvailable) {
    const client = await createSupabaseServerClient();
    const { data } = await client.auth.getUser();
    if (data.user) redirect("/app");
  }
  return (
    <WorkspaceShell
      businesses={[]}
      tenantName="Your workspace"
      unconnected
      connectionAvailable={connectionAvailable}
    >
      {children}
    </WorkspaceShell>
  );
}
