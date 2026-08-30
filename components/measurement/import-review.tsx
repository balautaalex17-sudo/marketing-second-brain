import { SubmitButton } from "@/components/forms/submit-button";
import type { MeasurementImportView } from "@/lib/measurement/manual-import-service";
import type { TenantRole } from "@/lib/tenancy/roles";

import {
  commitMeasurementImportAction,
  createMeasurementQualityAction,
} from "@/app/(protected)/app/businesses/[businessId]/measurement/actions";

interface ImportReviewProps {
  readonly businessId: string;
  readonly importView: MeasurementImportView;
  readonly role: TenantRole;
}

function exactDateTime(iso: string | undefined): string {
  return iso ?? "";
}

function RowTable({
  emptyMessage,
  rows,
}: {
  readonly emptyMessage: string;
  readonly rows: MeasurementImportView["acceptedRows"];
}) {
  if (rows.length === 0) return <p className="muted">{emptyMessage}</p>;
  return (
    <div className="table-scroll" tabIndex={0}>
      <table className="measurement-table">
        <thead>
          <tr>
            <th scope="col">Row</th>
            <th scope="col">Type</th>
            <th scope="col">Status</th>
            <th scope="col">Duplicate</th>
            <th scope="col">Result or error</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td>{row.rowNumber}</td>
              <td>{row.recordType ?? "—"}</td>
              <td>{row.status}</td>
              <td>{row.duplicateStatus}</td>
              <td>
                {row.canonicalId ? <code>{row.canonicalId}</code> : null}
                {row.errorCode ? (
                  <span className="row-error">
                    <strong>{row.errorCode}</strong>
                    {row.errorMessage ? ` · ${row.errorMessage}` : null}
                  </span>
                ) : null}
                {!row.canonicalId && !row.errorCode ? "Awaiting explicit commit" : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ImportReview({ businessId, importView, role }: ImportReviewProps) {
  const manager = role === "owner" || role === "admin";
  return (
    <section aria-labelledby="import-review-title" className="card measurement-panel stack">
      <div className="row spread">
        <div>
          <p className="eyebrow">Review</p>
          <h2 id="import-review-title">Import {importView.id.slice(0, 8)}</h2>
          <p className="muted">
            {importView.format} · created {new Date(importView.createdAt).toLocaleString()}
          </p>
        </div>
        <span className={`status-chip status-${importView.status.toLowerCase()}`}>
          {importView.status}
        </span>
      </div>

      <div className="measurement-stats" aria-label="Import row counts">
        <div>
          <strong>{importView.rowCount}</strong>
          <span>Total rows</span>
        </div>
        <div>
          <strong>{importView.acceptedCount}</strong>
          <span>Accepted</span>
        </div>
        <div>
          <strong>{importView.rejectedCount}</strong>
          <span>Rejected</span>
        </div>
        <div>
          <strong>{importView.duplicateCount}</strong>
          <span>Duplicates</span>
        </div>
      </div>

      <section className="stack compact-stack" aria-labelledby="accepted-rows-title">
        <h3 id="accepted-rows-title">Accepted rows</h3>
        <RowTable emptyMessage="No rows passed validation." rows={importView.acceptedRows} />
      </section>
      <section className="stack compact-stack" aria-labelledby="rejected-rows-title">
        <h3 id="rejected-rows-title">Rejected rows</h3>
        <RowTable emptyMessage="No rejected rows." rows={importView.rejectedRows} />
      </section>

      {importView.status === "READY" ? (
        manager ? (
          <form action={commitMeasurementImportAction} className="commit-box stack">
            <input name="businessId" type="hidden" value={businessId} />
            <input name="importId" type="hidden" value={importView.id} />
            <div>
              <h3>Explicit canonical commit</h3>
              <p className="muted">
                This commits only rows that passed both adapter and database validation. Rejected
                rows stay in staging for review.
              </p>
            </div>
            <SubmitButton pendingLabel="Committing accepted rows…">
              Commit {importView.acceptedCount} accepted rows
            </SubmitButton>
          </form>
        ) : (
          <p className="notice">
            Validation is complete. A business owner or admin must review and commit the accepted
            rows.
          </p>
        )
      ) : null}

      {importView.status === "COMMITTED" && manager ? (
        <form action={createMeasurementQualityAction} className="commit-box stack">
          <input name="businessId" type="hidden" value={businessId} />
          <input name="importId" type="hidden" value={importView.id} />
          <div>
            <h3>Quality assessment</h3>
            <p className="muted">
              Quality is evaluated per downstream use. Missing definitions or costs remain visible
              blockers instead of becoming zeros.
            </p>
          </div>
          <div className="two-column">
            <label className="field">
              Window start (ISO-8601 with timezone)
              <input
                defaultValue={exactDateTime(importView.windowFrom)}
                name="windowFrom"
                placeholder="2026-08-29T10:00:00.000Z"
                required
                type="text"
              />
              <span className="field-help">Keep the Z suffix or an explicit UTC offset.</span>
            </label>
            <label className="field">
              Window end (ISO-8601 with timezone)
              <input
                defaultValue={exactDateTime(importView.windowTo)}
                name="windowTo"
                placeholder="2026-08-29T10:01:00.000Z"
                required
                type="text"
              />
              <span className="field-help">Keep the Z suffix or an explicit UTC offset.</span>
            </label>
          </div>
          <label className="checkbox-field measurement-checkbox">
            <input name="createSnapshot" type="checkbox" value="true" />
            Create an immutable Measurement snapshot after the assessment
          </label>
          <SubmitButton pendingLabel="Assessing quality…">Create quality assessment</SubmitButton>
        </form>
      ) : null}
    </section>
  );
}
