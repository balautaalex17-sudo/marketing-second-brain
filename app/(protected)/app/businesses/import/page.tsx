import { requireTenantContext } from "@/lib/auth/require-user";
import { canManageKnowledge } from "@/lib/auth/permissions";
import { PageHeader } from "@/components/operator/primitives";
import { ProfileImport } from "@/components/operator/business/profile-import";
import { importProfileAction } from "./actions";

export default async function ImportBusinessPage() {
  const tenant = await requireTenantContext();
  return (
    <>
      <PageHeader
        title="Set up a business"
        description="Bring verified business information into its own private workspace and prepare the first marketing session."
      />
      <section className="op-panel" style={{ padding: 24 }}>
        {canManageKnowledge(tenant.role) ? (
          <ProfileImport action={importProfileAction} />
        ) : (
          <p>Only a workspace owner or admin can set up a business.</p>
        )}
      </section>
    </>
  );
}
