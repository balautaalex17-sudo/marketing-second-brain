import Link from "next/link";

import { EmptyKnowledgeState } from "@/components/memory/empty-knowledge-state";
import { canManageKnowledge } from "@/lib/auth/permissions";
import { requireTenantContext } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export default async function BusinessesPage() {
  const tenant = await requireTenantContext();
  const client = await createSupabaseServerClient();
  const { data: businesses } = await client
    .from("businesses")
    .select("id, name, description, industry, archived_at")
    .eq("tenant_id", tenant.tenantId)
    .order("name");
  const activeBusinesses = businesses?.filter((business) => !business.archived_at) ?? [];
  return (
    <section className="stack">
      <div className="row spread">
        <div>
          <h1>Businesses</h1>
          <p className="muted">Tenant-isolated business context.</p>
        </div>
        {canManageKnowledge(tenant.role) ? (
          <div className="row">
            <Link className="button" href="/app/businesses/import">
              Set up from business information
            </Link>
            <Link className="button secondary" href="/app/businesses/new">
              New empty business
            </Link>
          </div>
        ) : null}
      </div>
      <section className="card stack">
        {activeBusinesses.length === 0 ? (
          <EmptyKnowledgeState />
        ) : (
          <ul className="memory-list">
            {activeBusinesses.map((business) => (
              <li key={business.id}>
                <Link href={`/app/businesses/${business.id}`}>{business.name}</Link>
                <p>{business.description ?? "No description recorded."}</p>
                {business.industry ? <p className="muted">{business.industry}</p> : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
}
