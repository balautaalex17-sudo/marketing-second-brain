import Link from "next/link";
import { notFound } from "next/navigation";

import { requireTenantContext } from "@/lib/auth/require-user";
import { loadBusinessMembershipContext } from "@/lib/product-brain/business-membership-service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { eraseProductBrainBusinessAction } from "./lifecycle-actions";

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
  const membership = await loadBusinessMembershipContext(business.id);
  return (
    <div className="stack">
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
          <Link className="button" href={`/app/businesses/${business.id}/measurement`}>
            Open Measurement
          </Link>
          <Link className="button" href={`/app/businesses/${business.id}/memory`}>
            Manage memory
          </Link>
          <Link className="button secondary-button" href="/app/knowledge/claims">
            Tenant claims
          </Link>
          {membership.role === "owner" || membership.role === "admin" ? (
            <a className="button secondary-button" href={`/app/businesses/${business.id}/export`}>
              Download data export
            </a>
          ) : null}
        </div>
      </section>
      {membership.role === "owner" ? (
        <section className="card stack" aria-labelledby="delete-business-title">
          <div>
            <h2 id="delete-business-title">Delete business data</h2>
            <p className="muted">
              This permanently removes the business and its Product Brain data. A minimized audit
              receipt is retained for security and legal accountability.
            </p>
          </div>
          <form action={eraseProductBrainBusinessAction} className="stack">
            <input name="businessId" type="hidden" value={business.id} />
            <label className="field">
              Type <strong>DELETE {business.id}</strong> to confirm
              <input
                autoComplete="off"
                name="confirmation"
                pattern={`DELETE ${business.id}`}
                required
              />
            </label>
            <button className="button danger-button" type="submit">
              Permanently delete business
            </button>
          </form>
        </section>
      ) : null}
    </div>
  );
}
