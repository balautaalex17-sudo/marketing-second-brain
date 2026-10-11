import { StoredExecutionActivity } from "@/components/operator/execution/server-views";
import Link from "next/link";
import { loadOperatorBusiness } from "@/lib/operator/overview-service";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, EmptyState, ErrorState } from "@/components/operator/primitives";
import { formatDate, humanize } from "@/lib/operator/contracts";

export const metadata = { title: "Activity" };
export default async function ActivityPage({
  params,
  searchParams,
}: {
  params: Promise<{ businessId: string }>;
  searchParams: Promise<{ filter?: string }>;
}) {
  const { businessId } = await params;
  const { filter } = await searchParams;
  const { tenant } = await loadOperatorBusiness(businessId);
  const client = await createSupabaseServerClient();
  const [imports, ingestion, transitions, ledger, sessions] = await Promise.all([
    client
      .from("measurement_import_runs")
      .select("id, status, created_at, accepted_count, rejected_count")
      .eq("business_id", businessId)
      .eq("tenant_id", tenant.tenantId)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("ingestion_runs")
      .select("id, status, source_kind, requested_at, error_code")
      .eq("business_id", businessId)
      .eq("tenant_id", tenant.tenantId)
      .order("requested_at", { ascending: false })
      .limit(30),
    client
      .from("memory_state_transitions")
      .select("id, created_at, from_state, to_state, reason")
      .eq("business_id", businessId)
      .eq("tenant_id", tenant.tenantId)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("experiment_ledger_experiments")
      .select("id, current_state, created_at")
      .eq("business_id", businessId)
      .eq("tenant_id", tenant.tenantId)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("decision_records")
      .select("id, title, question, created_at")
      .eq("business_id", businessId)
      .eq("tenant_id", tenant.tenantId)
      .eq("decision_type", "FIRST_MARKETING_SESSION")
      .is("archived_at", null)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const base = `/app/businesses/${businessId}`;
  const rows = [
    ...(sessions.data ?? []).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: row.title,
      status: "Brief saved",
      detail: "The session question was recorded. Open Execution for the actual analysis status.",
      href: `${base}/execution`,
    })),
    ...(imports.data ?? []).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: "Measurement import",
      status: humanize(row.status),
      detail: `${row.accepted_count} accepted · ${row.rejected_count} rejected`,
      href: `${base}/measurement?import=${row.id}`,
    })),
    ...(ingestion.data ?? []).map((row) => ({
      id: row.id,
      at: row.requested_at,
      title:
        row.source_kind === "OWNER_PROFILE" ? "Business information imported" : "Website ingestion",
      status: humanize(row.status),
      detail: row.error_code
        ? "Ingestion did not complete. Review the source and retry from Business."
        : "Status reported by the ingestion service. No completion percentage supplied.",
      href: `${base}/brief`,
    })),
    ...(transitions.data ?? []).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: "Business evidence changed",
      status: humanize(row.to_state),
      detail: row.reason,
      href: `${base}/brief`,
    })),
    ...(ledger.data ?? []).map((row) => ({
      id: row.id,
      at: row.created_at,
      title: "Experiment recorded",
      status: humanize(row.current_state),
      detail: "Stored Ledger record. No execution authority is implied.",
      href: `${base}/execution/ledger`,
    })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .filter((row) => filter !== "failures" || /failed|error|cancelled/i.test(row.status));
  return (
    <>
      <PageHeader
        title="Activity"
        description="Recorded changes, import results, and problems that need follow-up."
      />
      <nav className="op-tabs" aria-label="Activity filters">
        <Link href={`${base}/activity`} aria-current={filter !== "failures" ? "page" : undefined}>
          All activity
        </Link>
        <Link
          href={`${base}/activity?filter=failures`}
          aria-current={filter === "failures" ? "page" : undefined}
        >
          Failures
        </Link>
      </nav>
      {[imports, ingestion, transitions, ledger, sessions].some((result) => result.error) ? (
        <ErrorState title="Some activity could not load">
          Available records are shown below. Refresh before treating this list as complete.
        </ErrorState>
      ) : null}
      <StoredExecutionActivity businessId={businessId} />
      <div className="op-content-grid">
        <section>
          {rows.length ? (
            <ul className="op-task-list">
              {rows.map((row) => (
                <li key={row.id}>
                  <div className="op-task-content">
                    <StatusBadge tone={/failed|error/i.test(row.status) ? "danger" : "neutral"}>
                      {row.status}
                    </StatusBadge>
                    <h3>
                      <Link href={row.href}>{row.title}</Link>
                    </h3>
                    <p>{row.detail}</p>
                    <p>{formatDate(row.at)} · UTC</p>
                  </div>
                  <Link
                    className="op-row-arrow"
                    href={row.href}
                    aria-label={`Inspect ${row.title}`}
                  >
                    →
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title={filter === "failures" ? "No failures returned" : "No activity recorded yet"}
              action={{ href: `${base}/measurement`, label: "Inspect data" }}
            >
              This view shows records returned for your business and role. Import data or review
              business evidence to begin a traceable history.
            </EmptyState>
          )}
        </section>
        <aside className="op-flow">
          <section className="op-panel">
            <h2>What this view covers</h2>
            <p className="op-prose">
              Up to 30 recent records from each available service. Import and review records are
              scoped to your current business role.
            </p>
          </section>
          <section>
            <h2>Operational monitoring</h2>
            <p className="op-prose">
              A production job and provider event stream is not connected. Unknown provider outcomes
              and missing events cannot be inferred from an empty list.
            </p>
            <Link className="op-text-link" href={`${base}/canary`}>
              Paid execution status →
            </Link>
          </section>
        </aside>
      </div>
    </>
  );
}
