import Link from "next/link";
import { notFound } from "next/navigation";

import { requireTenantContext } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

interface BusinessPageProps {
  params: Promise<{ businessId: string }>;
}

export default async function BusinessPage({ params }: BusinessPageProps) {
  const { businessId } = await params;
  const tenant = await requireTenantContext();
  const client = await createSupabaseServerClient();
  const { data: business } = await client
    .from("businesses")
    .select("id, name, description, industry, website_url")
    .eq("id", businessId)
    .eq("tenant_id", tenant.tenantId)
    .maybeSingle();
  if (!business) notFound();
  return (
    <section className="card stack">
      <div>
        <h1>{business.name}</h1>
        <p>{business.description ?? "No description recorded."}</p>
        {business.industry ? <p className="muted">Industry: {business.industry}</p> : null}
        {business.website_url ? (
          <p>
            <a href={business.website_url}>Recorded website</a>
          </p>
        ) : null}
      </div>
      <div className="row">
        <Link className="button" href={`/app/businesses/${business.id}/memory`}>
          Manage memory
        </Link>
        <Link className="button secondary-button" href="/app/knowledge/claims">
          Tenant claims
        </Link>
      </div>
    </section>
  );
}
