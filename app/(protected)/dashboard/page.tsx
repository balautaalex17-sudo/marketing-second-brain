import { requireTenantContext } from "@/lib/auth/require-user";

export default async function DashboardPage() {
  const tenant = await requireTenantContext();
  return (
    <section className="card stack">
      <div>
        <h1>{tenant.tenantName}</h1>
        <p className="muted">Phase 1 secure application foundation</p>
      </div>
      <dl className="stack">
        <div>
          <dt>Signed-in user</dt>
          <dd>{tenant.email ?? tenant.userId}</dd>
        </div>
        <div>
          <dt>Workspace</dt>
          <dd>{tenant.tenantSlug}</dd>
        </div>
        <div>
          <dt>Role</dt>
          <dd>{tenant.role}</dd>
        </div>
      </dl>
      <p className="notice">
        Marketing intelligence, competitor research, content generation, and recommendations are not
        implemented in this phase.
      </p>
    </section>
  );
}
