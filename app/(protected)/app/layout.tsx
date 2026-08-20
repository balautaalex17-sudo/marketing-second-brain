import { AppHeader } from "@/components/layout/app-header";
import { requireTenantContext } from "@/lib/auth/require-user";

import { signOutAction } from "../../(auth)/actions";

export default async function MemoryAppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const tenant = await requireTenantContext();
  return (
    <main className="shell stack">
      <AppHeader
        role={tenant.role}
        showAppNavigation
        signOutAction={signOutAction}
        tenantName={tenant.tenantName}
      />
      {children}
    </main>
  );
}
