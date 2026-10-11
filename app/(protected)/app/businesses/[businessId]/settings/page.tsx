import Link from "next/link";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { PageHeader } from "@/components/operator/primitives";
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const { business, membership } = await loadOperatorBusiness(businessId);
  return (
    <>
      <PageHeader title="Settings" description={`${business.name} · ${membership.role} access`} />
      <section className="op-panel">
        <h2>Business access and integrations</h2>
        <p>
          <Link href={`/app/businesses/${businessId}/channels`}>
            Set up channel accounts, tools and workflows →
          </Link>
        </p>
        <p>
          Provider execution, secret-vault composition, Measurement health and alert delivery
          require verified configuration. Paid activity remains disabled.
        </p>
        <p>
          <Link href={`/app/businesses/${businessId}/memory`}>
            Manage business members and evidence →
          </Link>
        </p>
        <p>
          <Link href={`/app/businesses/${businessId}/canary`}>
            Review existing paid-canary gates →
          </Link>
        </p>
        <p>
          <Link href={`/app/businesses/${businessId}/measurement`}>
            Inspect measurement sources →
          </Link>
        </p>
      </section>
    </>
  );
}
