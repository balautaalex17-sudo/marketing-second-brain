import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/require-user", () => ({ requireUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));

import {
  createMeasurementWorkflow,
  type MeasurementDatabaseClient,
  type MeasurementQuery,
} from "@/lib/measurement/manual-import-service";

type TableRow = Record<string, unknown>;

const businessId = "82000000-0000-4000-8000-000000000001";
const tenantId = "82000000-0000-4000-8000-000000000002";
const importId = "82000000-0000-4000-8000-000000000003";
const assessmentId = "82000000-0000-4000-8000-000000000004";
const snapshotId = "82000000-0000-4000-8000-000000000005";
const canonicalId = "82000000-0000-4000-8000-000000000006";

class MockQuery implements MeasurementQuery {
  private readonly filters: [string, unknown][] = [];
  private readonly minimums: [string, unknown][] = [];
  private readonly maximums: [string, unknown][] = [];
  private orderBy?: { column: string; ascending: boolean };
  private maximum?: number;
  private head = false;

  constructor(
    private readonly client: MockMeasurementClient,
    private readonly table: string,
  ) {}

  select(_columns: string, options?: Readonly<Record<string, unknown>>) {
    this.head = options?.head === true;
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push([column, value]);
    return this;
  }

  gte(column: string, value: unknown) {
    this.minimums.push([column, value]);
    return this;
  }

  in(column: string, values: readonly unknown[]) {
    this.filters.push([column, values]);
    return this;
  }

  lte(column: string, value: unknown) {
    this.maximums.push([column, value]);
    return this;
  }

  order(column: string, options?: Readonly<Record<string, unknown>>) {
    this.orderBy = { column, ascending: options?.ascending !== false };
    return this;
  }

  limit(count: number) {
    this.maximum = count;
    return this;
  }

  private rows() {
    let rows = [...(this.client.tables[this.table] ?? [])].filter((row) =>
      this.filters.every(([column, expected]) =>
        Array.isArray(expected) ? expected.includes(row[column]) : row[column] === expected,
      ),
    );
    rows = rows.filter(
      (row) =>
        this.minimums.every(([column, minimum]) => Number(row[column]) >= Number(minimum)) &&
        this.maximums.every(([column, maximum]) => Number(row[column]) <= Number(maximum)),
    );
    if (this.orderBy) {
      const { ascending, column } = this.orderBy;
      rows.sort(
        (left, right) =>
          String(left[column] ?? "").localeCompare(String(right[column] ?? "")) *
          (ascending ? 1 : -1),
      );
    }
    if (this.maximum !== undefined) rows = rows.slice(0, this.maximum);
    return rows;
  }

  private result(single = false) {
    const rows = this.rows();
    return {
      data: single ? (rows[0] ?? null) : this.head ? null : rows,
      error: null,
      count: this.head ? rows.length : null,
    };
  }

  maybeSingle() {
    return Promise.resolve(this.result(true));
  }

  then<TResult1 = Awaited<ReturnType<MockQuery["result"]>>, TResult2 = never>(
    onfulfilled?:
      | ((value: Awaited<ReturnType<MockQuery["result"]>>) => TResult1 | PromiseLike<TResult1>)
      | null,
    onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
  ): PromiseLike<TResult1 | TResult2> {
    return Promise.resolve(this.result()).then(onfulfilled, onrejected);
  }
}

class MockMeasurementClient implements MeasurementDatabaseClient {
  role: "owner" | "admin" | "editor" | "viewer" | undefined = "owner";
  conflictIdempotency = false;
  failStageCall?: number;
  stageCallCount = 0;
  readonly tables: Record<string, TableRow[]> = {
    businesses: [{ id: businessId, tenant_id: tenantId, name: "M2 Test Business" }],
    measurement_import_runs: [],
    measurement_staging_records: [],
    measurement_event_definitions: [],
    measurement_metric_definitions: [],
    measurement_events: [],
    measurement_financial_entries: [],
    measurement_quality_assessments: [],
    measurement_snapshots: [],
  };

  from(table: string) {
    return new MockQuery(this, table);
  }

  readonly rpc = vi.fn(async (functionName: string, args: Readonly<Record<string, unknown>>) => {
    if (functionName === "get_business_role") {
      return { data: args.p_business_id === businessId ? (this.role ?? null) : null, error: null };
    }
    if (functionName === "create_measurement_import") {
      if (this.conflictIdempotency) {
        return {
          data: null,
          error: { message: "Idempotency key was already used with different input." },
        };
      }
      const existing = this.tables.measurement_import_runs.find(
        (row) => row.idempotency_key === args.p_idempotency_key,
      );
      if (existing) {
        if (typeof existing.input_hash === "string" && existing.input_hash !== args.p_input_hash) {
          return {
            data: null,
            error: { message: "Idempotency key was already used with different input." },
          };
        }
        return { data: existing.id, error: null };
      }
      this.tables.measurement_import_runs.push({
        id: importId,
        business_id: businessId,
        input_hash: args.p_input_hash,
        input_format: args.p_input_format,
        idempotency_key: args.p_idempotency_key,
        status: "OPEN",
        row_count: 0,
        accepted_count: 0,
        rejected_count: 0,
        committed_count: 0,
        duplicate_count: 0,
        created_at: "2026-08-30T08:00:00.000Z",
        committed_at: null,
      });
      return { data: importId, error: null };
    }
    if (functionName === "stage_measurement_records") {
      this.stageCallCount += 1;
      if (this.stageCallCount === this.failStageCall) {
        return { data: null, error: { message: "Simulated staging interruption." } };
      }
      const records = args.p_records as readonly Record<string, unknown>[];
      for (const record of records) {
        this.tables.measurement_staging_records.push({
          id: `83000000-0000-4000-8000-${String(record.rowNumber).padStart(12, "0")}`,
          business_id: businessId,
          import_run_id: args.p_import_run_id,
          row_number: record.rowNumber,
          record_type: record.recordType ?? null,
          status: record.status === "ACCEPTED" ? "PENDING" : "REJECTED",
          duplicate_status: record.status === "ACCEPTED" ? "UNASSESSED" : "CONFLICT",
          input_hash: record.rowHash,
          error_code: record.errorCode ?? null,
          error_message: record.errorMessage ?? null,
          canonical_event_id: null,
          canonical_financial_entry_id: null,
          record_data: record.record ?? {},
        });
      }
      const run = this.tables.measurement_import_runs.find(
        (row) => row.id === args.p_import_run_id,
      );
      if (run) run.row_count = Number(run.row_count) + records.length;
      return { data: records.length, error: null };
    }
    if (functionName === "validate_measurement_import") {
      const rows = this.tables.measurement_staging_records.filter(
        (row) => row.import_run_id === args.p_import_run_id,
      );
      for (const row of rows) if (row.status === "PENDING") row.status = "ACCEPTED";
      const accepted = rows.filter((row) => row.status === "ACCEPTED").length;
      const rejected = rows.filter((row) => row.status === "REJECTED").length;
      const run = this.tables.measurement_import_runs.find(
        (row) => row.id === args.p_import_run_id,
      );
      if (run) {
        run.status = accepted === 0 && rejected > 0 ? "FAILED" : "READY";
        run.accepted_count = accepted;
        run.rejected_count = rejected;
      }
      return { data: { accepted, rejected }, error: null };
    }
    if (functionName === "commit_measurement_import") {
      const run = this.tables.measurement_import_runs.find(
        (row) => row.id === args.p_import_run_id,
      );
      if (run) {
        run.status = "COMMITTED";
        run.committed_count = 1;
        run.committed_at = "2026-08-30T08:05:00.000Z";
      }
      const row = this.tables.measurement_staging_records.find(
        (candidate) => candidate.import_run_id === args.p_import_run_id,
      );
      if (row) {
        row.status = "COMMITTED";
        row.duplicate_status = "UNIQUE";
        row.canonical_financial_entry_id = canonicalId;
      }
      return { data: { status: "COMMITTED" }, error: null };
    }
    if (functionName === "create_measurement_quality_assessment") {
      return { data: assessmentId, error: null };
    }
    if (functionName === "create_measurement_snapshot") {
      return { data: snapshotId, error: null };
    }
    if (functionName.startsWith("approve_measurement_")) {
      return { data: args.p_definition_id, error: null };
    }
    return { data: null, error: { message: "Unexpected RPC" } };
  });
}

function financialInput() {
  return {
    businessId,
    format: "JSON" as const,
    mappingKind: "FINANCIAL_ENTRY" as const,
    source: JSON.stringify([
      {
        record_uuid: "84000000-0000-4000-8000-000000000001",
        transaction_id: "pay-1",
        type: "REVENUE",
        amount: "2500",
        currency: "EUR",
        occurred: "2026-08-29T10:00:00.000Z",
        received: "2026-08-29T10:00:01.000Z",
      },
    ]),
    mapping: {
      record_id: "record_uuid",
      source_record_id: "transaction_id",
      entry_kind: "type",
      amount_minor: "amount",
      currency: "currency",
      occurred_at: "occurred",
      received_at: "received",
    },
    sourceProvider: "MANUAL",
    sourceIdentity: "finance-export",
    importIdempotencyKey: "finance-import-1",
  };
}

function chunkedFinancialInput() {
  const input = financialInput();
  return {
    ...input,
    source: JSON.stringify(
      Array.from({ length: 1001 }, (_, index) => ({
        transaction_id: `pay-${index + 1}`,
        type: "REVENUE",
        amount: "2500",
        currency: "EUR",
        occurred: "2026-08-29T10:00:00.000Z",
        received: "2026-08-29T10:00:01.000Z",
      })),
    ),
    mapping: {
      source_record_id: "transaction_id",
      entry_kind: "type",
      amount_minor: "amount",
      currency: "currency",
      occurred_at: "occurred",
      received_at: "received",
    },
    importIdempotencyKey: "finance-import-chunked",
  };
}

function behavioralInput(eventDefinitionId: string) {
  return {
    businessId,
    format: "JSON" as const,
    mappingKind: "BEHAVIORAL_EVENT" as const,
    source: JSON.stringify([
      {
        event_id: "event-1",
        event: "signup",
        occurred: "2026-08-29T10:00:00.000Z",
        received: "2026-08-29T10:00:01.000Z",
      },
    ]),
    mapping: {
      source_record_id: "event_id",
      event_name: "event",
      occurred_at: "occurred",
      received_at: "received",
    },
    sourceProvider: "MANUAL",
    sourceIdentity: "behavior-export",
    importIdempotencyKey: "behavior-import-1",
    eventDefinitionId,
  };
}

describe("Measurement M2 server workflow", () => {
  let client: MockMeasurementClient;

  beforeEach(() => {
    client = new MockMeasurementClient();
  });

  it("denies viewer upload before creating a staging import", async () => {
    client.role = "viewer";
    const report = vi.fn().mockResolvedValue(null);
    const workflow = createMeasurementWorkflow(client, { operationalReporter: { report } });

    await expect(workflow.createAndValidateImport(financialInput())).rejects.toMatchObject({
      code: "ACCESS_DENIED",
    });
    expect(client.rpc).not.toHaveBeenCalledWith("create_measurement_import", expect.anything());
    expect(report.mock.calls.map(([event]) => event.signal.event_kind)).toEqual([
      "MEASUREMENT_IMPORT",
      "TENANT_ACCESS_DENIAL",
      "MEASUREMENT_IMPORT",
    ]);
  });

  it("lets an editor create, stage, and validate an import without committing", async () => {
    client.role = "editor";
    const report = vi.fn().mockResolvedValue(null);
    const workflow = createMeasurementWorkflow(client, { operationalReporter: { report } });

    const result = await workflow.createAndValidateImport(financialInput());

    expect(result.status).toBe("READY");
    expect(result.acceptedCount).toBe(1);
    expect(result.acceptedRows).toHaveLength(1);
    expect(client.rpc).toHaveBeenCalledWith(
      "stage_measurement_records",
      expect.objectContaining({ p_import_run_id: importId }),
    );
    expect(client.rpc).not.toHaveBeenCalledWith("commit_measurement_import", expect.anything());
    expect(report.mock.calls.map(([event]) => event.signal.status)).toEqual([
      "VALIDATING",
      "READY",
    ]);
    expect(report.mock.calls[1]?.[0].artifactHashes[0]).toMatch(/^[a-f0-9]{64}$/u);
  });

  it.each(["owner", "admin"] as const)(
    "keeps %s commit explicit and returns canonical result IDs",
    async (role) => {
      client.role = role;
      await createMeasurementWorkflow(client).createAndValidateImport(financialInput());

      const result = await createMeasurementWorkflow(client).commitImport(businessId, importId);

      expect(result.status).toBe("COMMITTED");
      expect(result.acceptedRows[0]?.canonicalId).toBe(canonicalId);
    },
  );

  it("binds replay identity to the selected approved event-definition version", async () => {
    const firstDefinitionId = "82000000-0000-4000-8000-000000000010";
    const secondDefinitionId = "82000000-0000-4000-8000-000000000011";
    client.tables.measurement_event_definitions.push(
      {
        id: firstDefinitionId,
        business_id: businessId,
        canonical_event_name: "signup",
        version: 1,
        status: "APPROVED",
        effective_from: "2026-01-01T00:00:00.000Z",
      },
      {
        id: secondDefinitionId,
        business_id: businessId,
        canonical_event_name: "signup",
        version: 2,
        status: "APPROVED",
        effective_from: "2026-01-01T00:00:00.000Z",
      },
    );
    const workflow = createMeasurementWorkflow(client);

    await workflow.createAndValidateImport(behavioralInput(firstDefinitionId));

    await expect(
      workflow.createAndValidateImport(behavioralInput(secondDefinitionId)),
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
    expect(client.stageCallCount).toBe(1);
  });

  it("derives a stable retry key and resumes when the browser did not supply one", async () => {
    client.failStageCall = 2;
    const workflow = createMeasurementWorkflow(client);
    const { importIdempotencyKey, ...input } = chunkedFinancialInput();
    expect(importIdempotencyKey).toBe("finance-import-chunked");

    await expect(workflow.createAndValidateImport(input)).rejects.toMatchObject({
      code: "DATABASE_UNAVAILABLE",
    });
    expect(client.tables.measurement_import_runs[0]?.idempotency_key).toMatch(
      /^manual-[a-f0-9]{64}$/,
    );

    const result = await workflow.createAndValidateImport(input);

    expect(result.status).toBe("READY");
    expect(result.rowCount).toBe(1001);
    expect(client.tables.measurement_import_runs).toHaveLength(1);
  });

  it("denies editor commit even when the import is ready", async () => {
    client.role = "editor";
    const workflow = createMeasurementWorkflow(client);
    await workflow.createAndValidateImport(financialInput());

    await expect(workflow.commitImport(businessId, importId)).rejects.toMatchObject({
      code: "ACCESS_DENIED",
    });
  });

  it("returns an existing committed run for an identical replay without restaging", async () => {
    client.role = "owner";
    client.tables.measurement_import_runs.push({
      id: importId,
      business_id: businessId,
      input_format: "JSON",
      idempotency_key: "finance-import-1",
      status: "COMMITTED",
      row_count: 1,
      accepted_count: 1,
      rejected_count: 0,
      committed_count: 1,
      duplicate_count: 0,
      created_at: "2026-08-30T08:00:00.000Z",
      committed_at: "2026-08-30T08:05:00.000Z",
    });
    client.tables.measurement_staging_records.push({
      id: "83000000-0000-4000-8000-000000000001",
      business_id: businessId,
      import_run_id: importId,
      row_number: 1,
      record_type: "FINANCIAL_ENTRY",
      status: "COMMITTED",
      duplicate_status: "UNIQUE",
      error_code: null,
      error_message: null,
      canonical_event_id: null,
      canonical_financial_entry_id: canonicalId,
      record_data: { occurredAt: "2026-08-29T10:00:00.000Z" },
    });

    const result =
      await createMeasurementWorkflow(client).createAndValidateImport(financialInput());

    expect(result.id).toBe(importId);
    expect(client.rpc).not.toHaveBeenCalledWith("stage_measurement_records", expect.anything());
  });

  it("fails closed when an idempotency key is reused with conflicting input", async () => {
    client.conflictIdempotency = true;

    await expect(
      createMeasurementWorkflow(client).createAndValidateImport(financialInput()),
    ).rejects.toMatchObject({ code: "IDEMPOTENCY_CONFLICT" });
  });

  it("rejects oversized mapping metadata before creating an import", async () => {
    await expect(
      createMeasurementWorkflow(client).createAndValidateImport({
        ...financialInput(),
        mapping: { source_record_id: "x".repeat(121) },
      }),
    ).rejects.toBeInstanceOf(Error);
    expect(client.rpc).not.toHaveBeenCalledWith("create_measurement_import", expect.anything());
  });

  it("resumes a partially staged chunked import without omitting or duplicating rows", async () => {
    client.failStageCall = 2;
    const workflow = createMeasurementWorkflow(client);

    await expect(workflow.createAndValidateImport(chunkedFinancialInput())).rejects.toMatchObject({
      code: "DATABASE_UNAVAILABLE",
    });
    expect(client.tables.measurement_staging_records).toHaveLength(1000);
    expect(client.tables.measurement_import_runs[0]?.status).toBe("OPEN");

    const result = await workflow.createAndValidateImport(chunkedFinancialInput());

    expect(result.status).toBe("READY");
    expect(result.rowCount).toBe(1001);
    expect(result.acceptedCount).toBe(1001);
    expect(client.tables.measurement_staging_records).toHaveLength(1001);
  });

  it("rejects a behavioral import without an approved business definition", async () => {
    const input = financialInput();
    await expect(
      createMeasurementWorkflow(client).createAndValidateImport({
        ...input,
        mappingKind: "BEHAVIORAL_EVENT",
        eventDefinitionId: "84000000-0000-4000-8000-000000000002",
      }),
    ).rejects.toMatchObject({ code: "DEFINITION_MISSING" });
  });

  it("denies wrong-business and cross-tenant identifiers without exposing rows", async () => {
    const workflow = createMeasurementWorkflow(client);
    await expect(
      workflow.loadWorkspace("82000000-0000-4000-8000-000000000099"),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
    await expect(
      workflow.loadWorkspace("92000000-0000-4000-8000-000000000099"),
    ).rejects.toMatchObject({ code: "ACCESS_DENIED" });
  });

  it("creates governed quality evidence and an optional snapshot for an owner", async () => {
    client.role = "admin";
    const result = await createMeasurementWorkflow(client).createQualityAssessment({
      businessId,
      windowFrom: "2026-08-29T00:00:00.000Z",
      windowTo: "2026-08-30T00:00:00.000Z",
      createSnapshot: true,
    });

    expect(result).toEqual({ assessmentId, snapshotId });
    expect(client.rpc).toHaveBeenCalledWith(
      "create_measurement_quality_assessment",
      expect.objectContaining({ p_policy_version: "measurement.m1.quality.v1" }),
    );
  });

  it("surfaces affected-use quality blockers without raw row data", async () => {
    client.tables.measurement_quality_assessments.push({
      id: assessmentId,
      business_id: businessId,
      status: "FAIL",
      comparability: "NOT_COMPARABLE",
      window_from: "2026-08-29T00:00:00.000Z",
      window_to: "2026-08-30T00:00:00.000Z",
      evaluated_at: "2026-08-30T08:06:00.000Z",
      issues: [
        {
          code: "COST_INCOMPLETE",
          count: 1,
          affectedUses: ["CONTRIBUTION_MARGIN_ANALYSIS", "UNIT_ECONOMICS"],
        },
      ],
    });

    const workspace = await createMeasurementWorkflow(client).loadWorkspace(businessId);

    expect(workspace.qualityAssessments[0]?.blockers).toEqual([
      {
        code: "COST_INCOMPLETE",
        count: 1,
        affectedUses: ["CONTRIBUTION_MARGIN_ANALYSIS", "UNIT_ECONOMICS"],
      },
    ]);
  });
});
