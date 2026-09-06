import Link from "next/link";
import { notFound } from "next/navigation";

import { ImportReview } from "@/components/measurement/import-review";
import { ManualImportWizard } from "@/components/measurement/manual-import-wizard";
import { EvidenceInspector } from "@/components/operator/evidence-inspector";
import {
  BlockerPanel,
  EmptyState,
  PageHeader,
  StatusBadge,
} from "@/components/operator/primitives";
import {
  loadMeasurementWorkspace,
  MeasurementWorkflowError,
  type MeasurementDefinitionView,
} from "@/lib/measurement/manual-import-service";

import { approveMeasurementDefinitionAction } from "./actions";

interface MeasurementPageProps {
  readonly params: Promise<{ businessId: string }>;
  readonly searchParams: Promise<{
    error?: string;
    import?: string;
    notice?: string;
    quality?: string;
    snapshot?: string;
  }>;
}

const errors: Readonly<Record<string, string>> = {
  ACCESS_DENIED: "Your business role does not allow that Measurement operation.",
  IMPORT_NOT_FOUND: "That import is not available for this business.",
  INPUT_INVALID: "The file or field mapping is invalid. Review the limits and required fields.",
  IDEMPOTENCY_CONFLICT: "That import key was already used with different mapped input.",
  DEFINITION_MISSING: "An approved business definition required by this import is missing.",
  DATABASE_UNAVAILABLE: "Measurement could not complete the database operation.",
};

const notices: Readonly<Record<string, string>> = {
  VALIDATED: "Rows were staged and validated. Review accepted and rejected rows before commit.",
  COMMITTED: "Accepted rows were committed to canonical Measurement records.",
  QUALITY_CREATED: "A governed quality assessment was created.",
  SNAPSHOT_CREATED: "A governed quality assessment and immutable snapshot were created.",
  DEFINITION_APPROVED: "The Measurement definition is now approved.",
};

function DefinitionList({
  businessId,
  definitions,
  manager,
  title,
}: {
  readonly businessId: string;
  readonly definitions: readonly MeasurementDefinitionView[];
  readonly manager: boolean;
  readonly title: string;
}) {
  return (
    <section
      className="op-section"
      aria-labelledby={`${title.replaceAll(" ", "-").toLowerCase()}-heading`}
    >
      <h3 id={`${title.replaceAll(" ", "-").toLowerCase()}-heading`}>{title}</h3>
      {definitions.length === 0 ? (
        <p className="op-meta">No visible definitions.</p>
      ) : (
        <ul className="measurement-list">
          {definitions.map((definition) => (
            <li key={definition.id} className="op-definition-row">
              <div>
                <strong>{definition.key}</strong>
                <p className="op-meta">
                  {definition.category ? `${definition.category} · ` : null}v{definition.version} ·{" "}
                  {definition.status}
                </p>
              </div>
              {manager && definition.status === "DRAFT" ? (
                <form action={approveMeasurementDefinitionAction}>
                  <input name="businessId" type="hidden" value={businessId} />
                  <input name="definitionId" type="hidden" value={definition.id} />
                  <input name="kind" type="hidden" value={definition.kind} />
                  <button className="op-button op-button-secondary" type="submit">
                    Approve
                  </button>
                </form>
              ) : (
                <StatusBadge tone={definition.status === "APPROVED" ? "success" : "warning"}>
                  {definition.status}
                </StatusBadge>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function MeasurementPage({ params, searchParams }: MeasurementPageProps) {
  const { businessId } = await params;
  const search = await searchParams;
  let workspace;
  try {
    workspace = await loadMeasurementWorkspace(businessId, search.import);
  } catch (error) {
    if (
      error instanceof MeasurementWorkflowError &&
      (error.code === "ACCESS_DENIED" || error.code === "IMPORT_NOT_FOUND")
    ) {
      notFound();
    }
    throw error;
  }
  const manager = workspace.role === "owner" || workspace.role === "admin";
  const canUpload = workspace.role !== "viewer";
  const approvedEventDefinitions = workspace.eventDefinitions.filter(
    (definition) => definition.status === "APPROVED",
  );
  const visibleError = search.error ? (errors[search.error] ?? errors.DATABASE_UNAVAILABLE) : null;
  const visibleNotice = search.notice ? notices[search.notice] : null;
  const evidence = [
    {
      id: "measurement-imports",
      title: "Recent imports",
      kind: "Measurement" as const,
      excerpt:
        "Staged imports and row-level validation results returned by the Measurement workspace.",
      source: "Measurement import runs",
      limitation:
        "Imports remain staged until an authorized owner or admin explicitly commits accepted rows.",
    },
    {
      id: "measurement-quality",
      title: "Quality assessment",
      kind: "Measurement" as const,
      excerpt: "Affected uses and blockers are evaluated for the selected Measurement window.",
      source: "Measurement quality evidence",
      limitation: "Missing costs or definitions remain unknown and cannot be treated as zero.",
    },
    {
      id: "measurement-snapshots",
      title: "Immutable snapshot",
      kind: "Measurement" as const,
      excerpt: "A content hash pins the exact normalized evidence window used downstream.",
      source: "Measurement snapshot history",
      limitation: "A snapshot records evidence state; it does not authorize execution.",
    },
  ];

  return (
    <div className="op-flow">
      <PageHeader
        title="Measurement"
        description={`${workspace.business.name} · inspect source data, resolve quality blockers, and create a governed snapshot.`}
        meta={<span className="op-meta">Manual import · role: {workspace.role}</span>}
        action={
          <Link className="op-button op-button-secondary" href={`/app/businesses/${businessId}`}>
            Business overview
          </Link>
        }
      />
      <EvidenceInspector evidence={evidence}>
        {visibleError ? (
          <p className="op-alert op-alert-danger" role="alert">
            {visibleError}
          </p>
        ) : null}
        {visibleNotice ? (
          <p className="op-alert op-alert-success" role="status">
            {visibleNotice}
            {search.quality ? (
              <>
                {" "}
                Quality ID: <code>{search.quality}</code>.
              </>
            ) : null}
            {search.snapshot ? (
              <>
                {" "}
                Snapshot ID: <code>{search.snapshot}</code>.
              </>
            ) : null}
          </p>
        ) : null}

        <section aria-label="Canonical Measurement counts" className="op-metrics">
          <div>
            <span>Canonical events</span>
            <strong>{workspace.canonicalEventCount}</strong>
            <p className="op-meta">Accepted behavioral records</p>
          </div>
          <div>
            <span>Financial entries</span>
            <strong>{workspace.canonicalFinancialCount}</strong>
            <p className="op-meta">Accepted financial records</p>
          </div>
          <div>
            <span>Access</span>
            <strong>{workspace.role}</strong>
            <p className="op-meta">Server-authorized business role</p>
          </div>
        </section>

        <section className="op-section" aria-labelledby="recent-imports-title">
          <div>
            <h2 id="recent-imports-title">Recent imports</h2>
            <p className="op-meta">
              Viewers see completed imports. Editors see their own staging work. Owners and admins
              see all business imports.
            </p>
          </div>
          {workspace.recentImports.length === 0 ? (
            <EmptyState title="No imports yet">
              No imports are visible for this role yet.
            </EmptyState>
          ) : (
            <ul className="op-task-list">
              {workspace.recentImports.map((importRun) => (
                <li key={importRun.id}>
                  <div>
                    <strong>{importRun.format} manual import</strong>
                    <p className="op-meta">
                      {new Date(importRun.createdAt).toLocaleString()} · {importRun.acceptedCount}{" "}
                      accepted · {importRun.rejectedCount} rejected
                    </p>
                  </div>
                  <div className="row">
                    <StatusBadge
                      tone={
                        importRun.status === "COMMITTED"
                          ? "success"
                          : importRun.status === "FAILED"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {importRun.status}
                    </StatusBadge>
                    <Link
                      className="op-text-link"
                      href={`/app/businesses/${businessId}/measurement?import=${importRun.id}`}
                    >
                      Review rows
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {workspace.selectedImport ? (
          <ImportReview
            businessId={businessId}
            importView={workspace.selectedImport}
            role={workspace.role}
          />
        ) : null}

        {canUpload ? (
          <ManualImportWizard
            approvedEventDefinitions={approvedEventDefinitions}
            businessId={businessId}
          />
        ) : (
          <section className="card measurement-panel stack">
            <h2>Read-only access</h2>
            <p className="notice">
              Viewers can inspect completed imports, row errors, canonical result IDs, quality
              blockers, and snapshots. Upload and commit controls are intentionally unavailable.
            </p>
          </section>
        )}

        <section className="op-section" aria-labelledby="definitions-title">
          <div>
            <h2 id="definitions-title">Event and metric definitions</h2>
            <p className="op-meta">
              Only approved event definitions can authorize behavioral rows. Draft approval requires
              an owner or admin business role.
            </p>
          </div>
          <div className="op-content-grid">
            <DefinitionList
              businessId={businessId}
              definitions={workspace.eventDefinitions}
              manager={manager}
              title="Event definitions"
            />
            <DefinitionList
              businessId={businessId}
              definitions={workspace.metricDefinitions}
              manager={manager}
              title="Metric definitions"
            />
          </div>
        </section>

        <section className="op-content-grid">
          <div className="op-section">
            <div>
              <h2>Quality blockers</h2>
            </div>
            {workspace.qualityAssessments.length === 0 ? (
              <EmptyState title="No quality assessment">
                Create one after committing an import to make downstream availability explicit.
              </EmptyState>
            ) : (
              workspace.qualityAssessments.map((assessment) => (
                <BlockerPanel
                  key={assessment.id}
                  title={`${assessment.status} · ${assessment.comparability}`}
                >
                  {assessment.blockers.length === 0 ? (
                    <p>No recorded blockers.</p>
                  ) : (
                    <ul className="quality-list">
                      {assessment.blockers.map((blocker, index) => (
                        <li key={`${blocker.code}-${index}`}>
                          <strong>{blocker.code}</strong>
                          <span>
                            {blocker.affectedUses.join(", ") || "Affected uses not listed"}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </BlockerPanel>
              ))
            )}
          </div>

          <div className="op-section">
            <div>
              <h2>Recent snapshots</h2>
            </div>
            {workspace.snapshots.length === 0 ? (
              <EmptyState title="No snapshots yet">
                A snapshot records the exact window and content hash used by downstream analysis.
              </EmptyState>
            ) : (
              <ul className="op-task-list">
                {workspace.snapshots.map((snapshot) => (
                  <li key={snapshot.id}>
                    <div className="row spread">
                      <strong>Revision {snapshot.revision}</strong>
                      <StatusBadge>{snapshot.comparability}</StatusBadge>
                    </div>
                    <p className="op-meta">
                      {new Date(snapshot.windowFrom).toLocaleDateString()} to{" "}
                      {new Date(snapshot.windowTo).toLocaleDateString()}
                    </p>
                    <code>{snapshot.contentHash.slice(0, 20)}…</code>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <section className="op-section" aria-labelledby="definitions-help-title">
          <div className="op-section-heading">
            <h2 id="definitions-help-title">Definitions in plain language</h2>
          </div>
          <p className="op-prose">
            An event is something that happened, such as an order. A metric is a calculation over
            events, such as revenue after refunds. Approved definitions keep imports comparable over
            time.
          </p>
          <details className="op-details">
            <summary>Advanced details</summary>
            <p className="op-meta">
              Imports are staged first, validated row by row, and committed explicitly. Technical
              identifiers, hashes, and retry keys remain available in the underlying audit record.
            </p>
          </details>
        </section>
      </EvidenceInspector>
    </div>
  );
}
