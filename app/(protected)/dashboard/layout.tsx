import { AppHeader } from "@/components/layout/app-header";
import { requireTenantContext } from "@/lib/auth/require-user";

import { signOutAction } from "../../(auth)/actions";

export default async function DashboardLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const tenant = await requireTenantContext();
  return (
    <main className="shell stack">
      <AppHeader signOutAction={signOutAction} role={tenant.role} tenantName={tenant.tenantName} />
      {children}
    </main>
  );
}
