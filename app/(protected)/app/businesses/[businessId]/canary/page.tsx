import Link from "next/link";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import {
  ActionAvailability,
  BlockerPanel,
  PageHeader,
  StatusBadge,
} from "@/components/operator/primitives";
export const metadata = { title: "Paid execution review" };
export default async function CanaryPage({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  await loadOperatorBusiness(businessId);
  return (
    <>
      <PageHeader
        title="Paid execution review"
        description="Campaign review and spending authorization are separate decisions."
        meta={<StatusBadge>Execution disabled</StatusBadge>}
      />
      <div className="op-flow">
        <BlockerPanel title="No live execution is available">
          No authorized account, production dispatcher, or governed Measurement health adapter is
          composed for this workspace. A draft cannot authorize spending.
        </BlockerPanel>
        <dl className="op-definition-pairs">
          <div>
            <dt>Provider account</dt>
            <dd>Not authorized</dd>
          </div>
          <div>
            <dt>Campaign package</dt>
            <dd>No reviewable package loaded</dd>
          </div>
          <div>
            <dt>Approved limits</dt>
            <dd>No spending authorization</dd>
          </div>
          <div>
            <dt>Monitoring</dt>
            <dd>Production provider state is unknown</dd>
          </div>
        </dl>
        <ActionAvailability
          label="Authorize spending"
          reason="This interface has no spending-authorization or provider-write capability."
        />
        <Link className="op-text-link" href="/demo/fieldwork/canary">
          Inspect an isolated synthetic package →
        </Link>
      </div>
    </>
  );
}
