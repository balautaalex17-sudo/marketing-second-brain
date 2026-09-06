"use client";

import { useState } from "react";

import { SubmitButton } from "@/components/forms/submit-button";
import {
  behavioralMappingFields,
  financialMappingFields,
  inspectMeasurementSource,
  MEASUREMENT_M2_MAX_FILE_BYTES,
  MEASUREMENT_M2_MAX_ROWS,
  suggestMeasurementMapping,
  type MeasurementColumnMapping,
  type MeasurementManualFormat,
  type MeasurementMappingKind,
  type MeasurementSourceInspection,
} from "@/lib/measurement/manual-import-mapping";

import { validateMeasurementImportAction } from "@/app/(protected)/app/businesses/[businessId]/measurement/actions";

interface ManualImportWizardProps {
  readonly businessId: string;
  readonly approvedEventDefinitions: readonly {
    readonly id: string;
    readonly key: string;
    readonly version: number;
  }[];
}

function displayCell(value: string | undefined): string {
  if (!value) return "—";
  return value.length > 80 ? `${value.slice(0, 79)}…` : value;
}

export function ManualImportWizard({
  approvedEventDefinitions,
  businessId,
}: ManualImportWizardProps) {
  const [format, setFormat] = useState<MeasurementManualFormat>("JSON");
  const [mappingKind, setMappingKind] = useState<MeasurementMappingKind>("BEHAVIORAL_EVENT");
  const [inspection, setInspection] = useState<MeasurementSourceInspection | null>(null);
  const [mapping, setMapping] = useState<MeasurementColumnMapping>({});
  const [previewError, setPreviewError] = useState<string | null>(null);
  const fields =
    mappingKind === "BEHAVIORAL_EVENT" ? behavioralMappingFields : financialMappingFields;

  function changeMappingKind(nextKind: MeasurementMappingKind) {
    setMappingKind(nextKind);
    setMapping(inspection ? suggestMeasurementMapping(inspection.columns, nextKind) : {});
  }

  async function inspectFile(file: File | undefined) {
    setPreviewError(null);
    setInspection(null);
    setMapping({});
    if (!file) return;
    if (file.size > MEASUREMENT_M2_MAX_FILE_BYTES) {
      setPreviewError(`The file is larger than the ${MEASUREMENT_M2_MAX_FILE_BYTES}-byte limit.`);
      return;
    }
    try {
      const nextInspection = inspectMeasurementSource(format, await file.text());
      setInspection(nextInspection);
      setMapping(suggestMeasurementMapping(nextInspection.columns, mappingKind));
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : "The file could not be previewed.");
    }
  }

  const missingRequiredMapping = fields.some(
    (field) => field.required && !mapping[field.key]?.trim(),
  );
  const eventDefinitionMissing =
    mappingKind === "BEHAVIORAL_EVENT" && approvedEventDefinitions.length === 0;

  return (
    <section aria-labelledby="manual-import-title" className="op-panel op-flow">
      <div>
        <p className="op-meta">Manual import · integrated</p>
        <h2 id="manual-import-title">Map and validate a bounded file</h2>
        <p className="op-meta">
          JSON and CSV only. Maximum {MEASUREMENT_M2_MAX_FILE_BYTES.toLocaleString()} bytes and{" "}
          {MEASUREMENT_M2_MAX_ROWS.toLocaleString()} rows. The database validates accepted rows
          again before commit.
        </p>
      </div>

      <ol className="op-task-list" aria-label="Import steps">
        <li>Choose file</li>
        <li>Choose record type</li>
        <li>Preview columns</li>
        <li>Map fields</li>
        <li>Validate</li>
        <li>Review and commit</li>
      </ol>

      <form action={validateMeasurementImportAction} className="op-form">
        <input name="businessId" type="hidden" value={businessId} />
        <div className="op-content-grid">
          <label className="op-field">
            File format
            <select
              name="format"
              onChange={(event) => {
                setFormat(event.target.value as MeasurementManualFormat);
                setInspection(null);
                setMapping({});
                setPreviewError(null);
              }}
              value={format}
            >
              <option value="JSON">JSON array</option>
              <option value="CSV">CSV with header</option>
            </select>
          </label>
          <label className="op-field">
            Select file
            <input
              accept={format === "JSON" ? ".json,application/json" : ".csv,text/csv"}
              aria-describedby="file-limits"
              name="file"
              onChange={(event) => void inspectFile(event.target.files?.[0])}
              required
              type="file"
            />
            <span className="op-meta" id="file-limits">
              The server checks size before reading the file.
            </span>
          </label>
        </div>

        <fieldset className="op-panel">
          <legend>Canonical record type</legend>
          <label>
            <input
              checked={mappingKind === "BEHAVIORAL_EVENT"}
              name="mappingKind"
              onChange={() => changeMappingKind("BEHAVIORAL_EVENT")}
              type="radio"
              value="BEHAVIORAL_EVENT"
            />
            Behavioral events
          </label>
          <label>
            <input
              checked={mappingKind === "FINANCIAL_ENTRY"}
              name="mappingKind"
              onChange={() => changeMappingKind("FINANCIAL_ENTRY")}
              type="radio"
              value="FINANCIAL_ENTRY"
            />
            Financial entries
          </label>
        </fieldset>

        {previewError ? (
          <p className="op-alert op-alert-danger" role="alert">
            {previewError}
          </p>
        ) : null}

        {inspection ? (
          <section className="op-section" aria-labelledby="column-preview-title">
            <div className="row spread">
              <div>
                <h3 id="column-preview-title">Column preview</h3>
                <p className="op-meta">
                  {inspection.rowCount.toLocaleString()} rows · {inspection.columns.length} columns
                </p>
              </div>
              <span className="op-badge op-badge-success">
                <span aria-hidden="true" className="op-status-dot" />
                Parsed
              </span>
            </div>
            <div className="op-table-scroll" tabIndex={0}>
              <table className="op-table">
                <thead>
                  <tr>
                    {inspection.columns.map((column) => (
                      <th key={column} scope="col">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {inspection.previewRows.map((row, index) => (
                    <tr key={index}>
                      {inspection.columns.map((column) => (
                        <td key={column}>{displayCell(row[column])}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="op-meta">
              Formula-like text such as =SUM(A1:A2) remains plain text and is never executed.
            </p>
          </section>
        ) : null}

        {inspection ? (
          <section className="op-section" aria-labelledby="field-mapping-title">
            <div>
              <h3 id="field-mapping-title">Field mapping</h3>
              <p className="op-meta">Required fields must point to one parsed source column.</p>
            </div>
            <div className="mapping-grid">
              {fields.map((field) => (
                <label className="op-field" key={field.key}>
                  <span>
                    {field.label} {field.required ? <strong aria-label="required">*</strong> : null}
                  </span>
                  <select
                    name={`map__${field.key}`}
                    onChange={(event) =>
                      setMapping((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                    required={field.required}
                    value={mapping[field.key] ?? ""}
                  >
                    <option value="">{field.required ? "Choose a column" : "Not mapped"}</option>
                    {inspection.columns.map((column) => (
                      <option key={column} value={column}>
                        {column}
                      </option>
                    ))}
                  </select>
                  <span className="op-meta">{field.help}</span>
                </label>
              ))}
            </div>
          </section>
        ) : null}

        <div className="op-content-grid">
          <label className="op-field">
            Source provider
            <input defaultValue="MANUAL" maxLength={120} name="sourceProvider" required />
            <span className="op-meta">A label only. No provider connection is created.</span>
          </label>
          <label className="op-field">
            Source identity
            <input defaultValue="manual-upload" maxLength={200} name="sourceIdentity" required />
            <span className="op-meta">Stable name for this export source.</span>
          </label>
        </div>

        {mappingKind === "BEHAVIORAL_EVENT" ? (
          <label className="op-field">
            Approved event definition
            <select disabled={eventDefinitionMissing} name="eventDefinitionId" required>
              <option value="">Choose an approved definition</option>
              {approvedEventDefinitions.map((definition) => (
                <option key={definition.id} value={definition.id}>
                  {definition.key} · v{definition.version}
                </option>
              ))}
            </select>
            {eventDefinitionMissing ? (
              <span className="op-alert op-alert-danger">
                No approved event definition is available.
              </span>
            ) : null}
          </label>
        ) : null}

        <details className="op-details">
          <summary>Advanced import controls</summary>
          <label className="op-field">
            Import retry key (optional)
            <input maxLength={200} name="importIdempotencyKey" />
            <span className="op-meta">
              Leave blank to derive a stable key from the mapped input and approved definition. A
              custom key can label a planned replay.
            </span>
          </label>
        </details>

        <SubmitButton className="op-button" pendingLabel="Validating rows…">
          Validate rows
        </SubmitButton>
        {missingRequiredMapping && inspection ? (
          <p className="op-meta">Map every required field before validation.</p>
        ) : null}
      </form>
    </section>
  );
}
