import { Experiments } from "@/components/operator/decisions/experiments";
import { loadLedgerView } from "@/lib/operator/diagnosis-service";
import Link from "next/link";
export default async function Page({ params }: { params: Promise<{ businessId: string }> }) {
  const { businessId } = await params;
  const base = `/app/businesses/${businessId}`;
  return (
    <>
      <Link href={`${base}/execution?view=experiments`}>← Execution</Link>
      <Experiments model={await loadLedgerView(businessId)} base={base} />
    </>
  );
}
