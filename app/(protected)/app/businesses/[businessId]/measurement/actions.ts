"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  MEASUREMENT_M2_MAX_FILE_BYTES,
  MeasurementWindowTimestampError,
  normalizeMeasurementWindowTimestamp,
} from "@/lib/measurement/manual-import-mapping";
import {
  approveMeasurementDefinition,
  commitMeasurementImport,
  createAndValidateMeasurementImport,
  createMeasurementQualityAssessment,
  MeasurementWorkflowError,
} from "@/lib/measurement/manual-import-service";

const uuidSchema = z.string().uuid();

function text(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function errorCode(error: unknown): string {
  if (error instanceof MeasurementWorkflowError) return error.code;
  if (error instanceof MeasurementWindowTimestampError) return "INPUT_INVALID";
  if (error instanceof z.ZodError) return "INPUT_INVALID";
  return "DATABASE_UNAVAILABLE";
}

function measurementPath(businessId: string, parameters: Readonly<Record<string, string>>) {
  const search = new URLSearchParams(parameters);
  return `/app/businesses/${businessId}/measurement?${search.toString()}`;
}

function mappedColumns(data: FormData): Readonly<Record<string, string>> {
  const mapping: Record<string, string> = {};
  for (const [key, value] of data.entries()) {
    if (!key.startsWith("map__") || typeof value !== "string") continue;
    if (key.length > 65 || value.length > 120 || Object.keys(mapping).length >= 30) {
      throw new MeasurementWorkflowError("INPUT_INVALID", "The field mapping is too large.");
    }
    if (value.trim()) mapping[key.slice(5)] = value.trim();
  }
  return mapping;
}

function isoTimestamp(data: FormData, name: string): string {
  return normalizeMeasurementWindowTimestamp(text(data, name));
}

export async function validateMeasurementImportAction(data: FormData): Promise<void> {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  let destination: string;
  try {
    const file = data.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > MEASUREMENT_M2_MAX_FILE_BYTES) {
      throw new MeasurementWorkflowError(
        "INPUT_INVALID",
        `Choose a file no larger than ${MEASUREMENT_M2_MAX_FILE_BYTES} bytes.`,
      );
    }
    const result = await createAndValidateMeasurementImport({
      businessId,
      format: z.enum(["JSON", "CSV"]).parse(text(data, "format")),
      mappingKind: z.enum(["BEHAVIORAL_EVENT", "FINANCIAL_ENTRY"]).parse(text(data, "mappingKind")),
      source: await file.text(),
      mapping: mappedColumns(data),
      sourceProvider: text(data, "sourceProvider"),
      sourceIdentity: text(data, "sourceIdentity"),
      importIdempotencyKey: text(data, "importIdempotencyKey"),
      ...(text(data, "eventDefinitionId")
        ? { eventDefinitionId: uuidSchema.parse(text(data, "eventDefinitionId")) }
        : {}),
    });
    destination = measurementPath(businessId, {
      import: result.id,
      notice: "VALIDATED",
    });
  } catch (error) {
    destination = measurementPath(businessId, { error: errorCode(error) });
  }
  redirect(destination);
}

export async function commitMeasurementImportAction(data: FormData): Promise<void> {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  const importId = uuidSchema.parse(text(data, "importId"));
  let destination: string;
  try {
    await commitMeasurementImport(businessId, importId);
    revalidatePath(`/app/businesses/${businessId}/measurement`);
    destination = measurementPath(businessId, { import: importId, notice: "COMMITTED" });
  } catch (error) {
    destination = measurementPath(businessId, { import: importId, error: errorCode(error) });
  }
  redirect(destination);
}

export async function createMeasurementQualityAction(data: FormData): Promise<void> {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  const importId = uuidSchema.parse(text(data, "importId"));
  let destination: string;
  try {
    const result = await createMeasurementQualityAssessment({
      businessId,
      windowFrom: isoTimestamp(data, "windowFrom"),
      windowTo: isoTimestamp(data, "windowTo"),
      createSnapshot: data.get("createSnapshot") === "true",
    });
    revalidatePath(`/app/businesses/${businessId}/measurement`);
    destination = measurementPath(businessId, {
      import: importId,
      quality: result.assessmentId,
      ...(result.snapshotId ? { snapshot: result.snapshotId } : {}),
      notice: result.snapshotId ? "SNAPSHOT_CREATED" : "QUALITY_CREATED",
    });
  } catch (error) {
    destination = measurementPath(businessId, { import: importId, error: errorCode(error) });
  }
  redirect(destination);
}

export async function approveMeasurementDefinitionAction(data: FormData): Promise<void> {
  const businessId = uuidSchema.parse(text(data, "businessId"));
  let destination: string;
  try {
    await approveMeasurementDefinition({
      businessId,
      definitionId: uuidSchema.parse(text(data, "definitionId")),
      kind: z.enum(["EVENT", "METRIC"]).parse(text(data, "kind")),
    });
    revalidatePath(`/app/businesses/${businessId}/measurement`);
    destination = measurementPath(businessId, { notice: "DEFINITION_APPROVED" });
  } catch (error) {
    destination = measurementPath(businessId, { error: errorCode(error) });
  }
  redirect(destination);
}
