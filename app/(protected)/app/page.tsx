import Link from "next/link";

import { requireTenantContext } from "@/lib/auth/require-user";

export default async function ProtectedAppPage() {
  await requireTenantContext();
  return (
    <section className="card stack">
      <div>
        <h1>Memory foundation</h1>
        <p className="muted">
          Manage empty, reviewable knowledge infrastructure without generation or ingestion.
        </p>
      </div>
      <div className="row">
        <Link className="button" href="/app/businesses">
          Businesses
        </Link>
        <Link className="button secondary-button" href="/app/knowledge/sources">
          Knowledge registry
        </Link>
      </div>
    </section>
  );
}
