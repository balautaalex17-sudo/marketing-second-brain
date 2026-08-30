import Link from "next/link";
import { notFound } from "next/navigation";

import { ImportReview } from "@/components/measurement/import-review";
import { ManualImportWizard } from "@/components/measurement/manual-import-wizard";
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
    <section className="definition-list stack compact-stack">
      <h3>{title}</h3>
      {definitions.length === 0 ? (
        <p className="muted">No visible definitions.</p>
      ) : (
        <ul className="measurement-list">
          {definitions.map((definition) => (
            <li key={definition.id}>
              <div>
                <strong>{definition.key}</strong>
                <p className="muted">
                  {definition.category ? `${definition.category} · ` : null}v{definition.version} ·{" "}
                  {definition.status}
                </p>
              </div>
              {manager && definition.status === "DRAFT" ? (
                <form action={approveMeasurementDefinitionAction}>
                  <input name="businessId" type="hidden" value={businessId} />
                  <input name="definitionId" type="hidden" value={definition.id} />
                  <input name="kind" type="hidden" value={definition.kind} />
                  <button className="button secondary-button" type="submit">
                    Approve
                  </button>
                </form>
              ) : (
                <span className={`status-chip status-${definition.status.toLowerCase()}`}>
                  {definition.status}
                </span>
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

  return (
    <div className="measurement-page stack">
      <div className="row spread measurement-heading">
        <div>
          <p className="eyebrow">Business Measurement</p>
          <h1>{workspace.business.name}</h1>
          <p className="muted">
            Manual evidence staging, canonical commit, quality gates, and immutable snapshots.
          </p>
        </div>
        <Link className="button secondary-button" href={`/app/businesses/${businessId}`}>
          Business overview
        </Link>
      </div>

      {visibleError ? (
        <p className="notice error-notice" role="alert">
          {visibleError}
        </p>
      ) : null}
      {visibleNotice ? (
        <p className="notice success-notice" role="status">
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

      <section aria-label="Canonical Measurement counts" className="measurement-overview">
        <div className="summary-card">
          <span>Canonical events</span>
          <strong>{workspace.canonicalEventCount}</strong>
        </div>
        <div className="summary-card">
          <span>Financial entries</span>
          <strong>{workspace.canonicalFinancialCount}</strong>
        </div>
        <div className="summary-card">
          <span>Business role</span>
          <strong className="summary-role">{workspace.role}</strong>
        </div>
      </section>

      <section className="card measurement-panel stack" aria-labelledby="recent-imports-title">
        <div>
          <p className="eyebrow">History</p>
          <h2 id="recent-imports-title">Recent imports</h2>
          <p className="muted">
            Viewers see completed imports. Editors see their own staging work. Owners and admins see
            all business imports.
          </p>
        </div>
        {workspace.recentImports.length === 0 ? (
          <p className="empty-state">No imports are visible for this role yet.</p>
        ) : (
          <ul className="import-list">
            {workspace.recentImports.map((importRun) => (
              <li key={importRun.id}>
                <div>
                  <strong>{importRun.format} manual import</strong>
                  <p className="muted">
                    {new Date(importRun.createdAt).toLocaleString()} · {importRun.acceptedCount}{" "}
                    accepted · {importRun.rejectedCount} rejected
                  </p>
                </div>
                <div className="row">
                  <span className={`status-chip status-${importRun.status.toLowerCase()}`}>
                    {importRun.status}
                  </span>
                  <Link
                    className="text-button"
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

      <section className="card measurement-panel stack" aria-labelledby="definitions-title">
        <div>
          <p className="eyebrow">Governed meaning</p>
          <h2 id="definitions-title">Event and metric definitions</h2>
          <p className="muted">
            Only approved event definitions can authorize behavioral rows. Draft approval requires
            an owner or admin business role.
          </p>
        </div>
        <div className="two-column">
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

      <section className="two-column measurement-lower-grid">
        <div className="card measurement-panel stack">
          <div>
            <p className="eyebrow">Affected-use quality</p>
            <h2>Quality blockers</h2>
          </div>
          {workspace.qualityAssessments.length === 0 ? (
            <p className="empty-state">No quality assessment has been created.</p>
          ) : (
            workspace.qualityAssessments.map((assessment) => (
              <article className="quality-card stack compact-stack" key={assessment.id}>
                <div className="row spread">
                  <strong>{assessment.status}</strong>
                  <span>{assessment.comparability}</span>
                </div>
                {assessment.blockers.length === 0 ? (
                  <p className="muted">No recorded blockers.</p>
                ) : (
                  <ul className="quality-list">
                    {assessment.blockers.map((blocker, index) => (
                      <li key={`${blocker.code}-${index}`}>
                        <strong>{blocker.code}</strong>
                        <span>{blocker.affectedUses.join(", ") || "Affected uses not listed"}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))
          )}
        </div>

        <div className="card measurement-panel stack">
          <div>
            <p className="eyebrow">Immutable evidence</p>
            <h2>Recent snapshots</h2>
          </div>
          {workspace.snapshots.length === 0 ? (
            <p className="empty-state">No Measurement snapshots yet.</p>
          ) : (
            <ul className="snapshot-list">
              {workspace.snapshots.map((snapshot) => (
                <li key={snapshot.id}>
                  <div className="row spread">
                    <strong>Revision {snapshot.revision}</strong>
                    <span className="status-chip">{snapshot.comparability}</span>
                  </div>
                  <p className="muted">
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
    </div>
  );
}
