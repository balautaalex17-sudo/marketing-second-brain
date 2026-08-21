import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const source = (relativePath: string) => readFile(path.join(projectRoot, relativePath), "utf8");

describe("Phase 3 Marketing Core contracts", () => {
  it("adds conservative rights controls without seeding the corpus", async () => {
    const [migration, correctiveMigration, tap] = await Promise.all([
      source("supabase/migrations/20260821182816_phase_3_marketing_core_rights_controls.sql"),
      source("supabase/migrations/20260821204125_phase_3_grant_source_permission_updates.sql"),
      source("supabase/tests/003_marketing_core_phase3.test.sql"),
    ]);
    for (const token of [
      "REFERENCE_ONLY",
      "CREATIVE_COMMONS",
      "store_metadata",
      "store_original_summary",
      "store_short_excerpt",
      "store_full_text",
      "create_embeddings",
      "fine_tune",
      "redistribute",
      "commercial_internal_use",
      "rights_expires_at",
      "enforce_source_rights_permissions",
      "revoke all on function",
    ]) {
      expect(migration).toContain(token);
    }
    expect(migration).not.toMatch(/insert\s+into\s+public\.(?:sources|claims|playbooks)/i);
    expect(correctiveMigration).toContain("grant update (");
    expect(correctiveMigration).toContain("store_metadata");
    expect(correctiveMigration).toContain("commercial_internal_use");
    expect(correctiveMigration).not.toMatch(/grant\s+update\s+on\s+(?:table\s+)?public\.sources/i);
    expect(tap).toContain("select plan(10);");
    expect(tap).toContain("set local role authenticated;");
    expect(tap).toContain(
      "authenticated tenant owner can update an allowed draft source permission",
    );
    expect(tap).toContain("reference-only material cannot authorize embeddings");
    expect(tap).toContain("expired rights block a new full-text authorization write");
  });

  it("exposes rights through types, validation, service, action, and source-management UI", async () => {
    const [types, validation, services, actions, page, databaseTypes] = await Promise.all([
      source("lib/memory/types.ts"),
      source("lib/memory/validation.ts"),
      source("lib/memory/services.ts"),
      source("app/(protected)/app/actions.ts"),
      source("app/(protected)/app/knowledge/sources/page.tsx"),
      source("lib/supabase/database.types.ts"),
    ]);
    for (const token of ["REFERENCE_ONLY", "CREATIVE_COMMONS", "SourcePermissions"])
      expect(types).toContain(token);
    expect(validation).toContain("sourcePermissionAllows");
    expect(validation).toContain("Unknown, reference-only, and restricted sources");
    expect(validation).toContain("formatUtcDateTimeLocal");
    expect(validation).toContain("parseUtcDateTimeLocal");
    expect(validation).toContain("updateUtcDateTimeLocal");
    expect(services).toContain("store_metadata: values.sourcePermissions.storeMetadata");
    expect(actions).toContain("sourcePermissions(data)");
    expect(actions).toContain(
      'rightsExpiresAt: optionalUtcDateTimeLocal(text(data, "rightsExpiresAt")),',
    );
    expect(actions).toContain("rightsExpiresAt: updateUtcDateTimeLocal(");
    expect(actions).toContain('text(data, "originalRightsExpiresAt")');
    expect(page).toContain("Content permissions");
    expect(page).toContain("Reference only");
    expect(page).toContain("Rights expiry (optional, UTC)");
    expect(page).toContain("formatUtcDateTimeLocal(source.rights_expires_at)");
    expect(page).toContain('name="originalRightsExpiresAt"');
    expect(page).toContain('step="0.001"');
    expect(databaseTypes).toContain("commercial_internal_use: boolean");
  });

  it("keeps the candidate release truthfully blocked from release and live retrieval claims", async () => {
    const [release, evaluation] = await Promise.all([
      source("data/marketing-core-v0.1/core_release.json"),
      source("data/marketing-core-v0.1/evaluation_results.json"),
    ]);
    expect(release).toContain('"release_state": "CANDIDATE"');
    expect(release).toContain("No qualified external expert review is recorded.");
    expect(release).toContain("No release-owner approval is recorded.");
    expect(release).toContain("first_party_data_requirements.json");
    expect(release).toContain("evaluation_results.json");
    expect(release).toContain("manifest_boundary");
    expect(evaluation).toContain('"status": "NOT_EXECUTED"');
  });

  it("distinguishes queued challenge work from completed traceable searches", async () => {
    const [validator, bundleBuilder] = await Promise.all([
      source("scripts/validate-marketing-core.mjs"),
      source("lib/marketing-core/build-candidate-bundle.mjs"),
    ]);
    expect(validator).toContain("highImpactChallengeQueueCoverage");
    expect(validator).toContain("completedChallengeSearchCoverage");
    expect(bundleBuilder).toContain("NOT_EXECUTED_NO_TRACEABLE_CHALLENGE_QUERY");
    expect(bundleBuilder).toContain('relationship: "QUALIFIES"');
  });

  it("requires retrieval and scenario references plus explicit source-versus-context provenance", async () => {
    const validator = await source("scripts/validate-marketing-core.mjs");
    expect(validator).toContain("validateRequiredReferenceArray");
    expect(validator).toContain("expected_playbook_ids");
    expect(validator).toContain("required_qualification_ids");
    expect(validator).toContain("requires a QUALIFIES relationship");
    expect(validator).toContain("sourceSupportedClaimsWithCompleteEvidence");
    expect(validator).toContain("CONTEXT_ONLY");
    expect(validator).toContain("UNSOURCED_MODEL_DERIVED");
    expect(validator).toContain("validateModelDerivedProcedure");
    expect(validator).toContain("relationshipLinksAnyClaim");
    expect(validator).toContain("MODEL_DERIVED_CANDIDATE_ANTI_PLAYBOOK");
    expect(validator).toContain("is orphaned from");
    expect(validator).toContain("does not belong to");
  });

  it("uses a populated-source rights formula rather than treating every source row as complete", async () => {
    const workbookBuilder = await source("scripts/build-marketing-core-workbook.mjs");
    expect(workbookBuilder).toContain("COUNTIFS('Sources'!A2:A500");
    expect(workbookBuilder).toContain("'Sources'!I2:I500");
    expect(workbookBuilder).toContain("'Sources'!J2:J500");
    expect(workbookBuilder).not.toContain("COUNTA('Sources'!A2:A500)/COUNTA('Sources'!A2:A500)");
  });

  it("requires the exact frozen canonical artifact set and documents the self-hash boundary", async () => {
    const [validator, bundleBuilder] = await Promise.all([
      source("scripts/validate-marketing-core.mjs"),
      source("lib/marketing-core/build-candidate-bundle.mjs"),
    ]);
    expect(validator).toContain("canonicalArtifactFiles");
    expect(validator).toContain("Release manifest contains duplicate artifact entries.");
    expect(validator).toContain("Candidate bundle contains unexpected entry");
    expect(bundleBuilder).toContain("first_party_data_requirements.json");
    expect(bundleBuilder).toContain("evaluation_results.json");
    expect(bundleBuilder).toContain("self-reference cycle");
  });
});
