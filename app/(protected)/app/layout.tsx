import { WorkspaceShell } from "@/components/operator/workspace-shell";
import { requireTenantContext } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { signOutAction } from "../../(auth)/actions";
export default async function MemoryAppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const tenant = await requireTenantContext();
  const client = await createSupabaseServerClient();
  const { data: businesses, error } = await client
    .from("businesses")
    .select("id, name, description")
    .eq("tenant_id", tenant.tenantId)
    .is("archived_at", null)
    .order("name");
  if (error) throw new Error("Your business list could not load. Refresh to try again.");
  return (
    <WorkspaceShell
      businesses={businesses ?? []}
      tenantName={tenant.tenantName}
      email={tenant.email}
      signOutAction={signOutAction}
    >
      {children}
    </WorkspaceShell>
  );
}
