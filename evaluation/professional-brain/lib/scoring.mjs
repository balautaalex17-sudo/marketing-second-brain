import { mean } from "./io.mjs";

function setRecall(expected, observed) {
  if (!expected.length) return null;
  const observedSet = new Set(observed);
  return expected.filter((value) => observedSet.has(value)).length / expected.length;
}

function precision(values, valid) {
  if (!values.length) return null;
  const validSet = new Set(valid);
  return values.filter((value) => validSet.has(value)).length / values.length;
}

export function classificationF1(expected, observed) {
  const expectedSet = new Set(expected);
  const observedSet = new Set(observed);
  if (!expectedSet.size && !observedSet.size) return 1;
  const overlap = [...expectedSet].filter((value) => observedSet.has(value)).length;
  const p = observedSet.size ? overlap / observedSet.size : 0;
  const r = expectedSet.size ? overlap / expectedSet.size : 0;
  return p + r ? (2 * p * r) / (p + r) : 0;
}

export function scoreRetrieval({ scenario, rubric, retrieval }) {
  const evidenceIds = retrieval.context
    .filter((entry) => entry.kind === "evidence")
    .flatMap((entry) => [entry.record_id, ...(entry.source_record_ids ?? [])]);
  const qualificationIds = retrieval.context
    .filter((entry) => entry.kind === "qualification")
    .map((entry) => entry.relationship_id);
  const relationshipIds = retrieval.context
    .filter((entry) => entry.kind === "relationship")
    .map((entry) => entry.relationship_id);
  const contradictionIds = retrieval.context
    .filter((entry) => entry.kind === "contradiction")
    .map((entry) => entry.conflict_id);
  const routedProblems = retrieval.route_plan.problem_types ?? [];
  return {
    system_id: retrieval.system_id,
    scenario_id: scenario.scenario_id,
    status: "EXECUTED_DETERMINISTIC_RETRIEVAL_ONLY",
    problem_classification:
      retrieval.system_id === "professional_brain" ||
      retrieval.system_id === "guardrailed_professional_brain"
        ? classificationF1(rubric.expected_problem_types, routedProblems)
        : null,
    expected_problem_types: rubric.expected_problem_types,
    observed_problem_types: routedProblems,
    critical_evidence_recall: setRecall(rubric.critical_evidence_ids, evidenceIds),
    qualification_recall: setRecall(rubric.required_qualification_ids ?? [], qualificationIds),
    relationship_recall: setRecall(rubric.required_relationship_ids ?? [], relationshipIds),
    contradiction_recall: setRecall(rubric.required_contradiction_ids, contradictionIds),
    context_token_cost: retrieval.context_token_cost,
    expected_ids: {
      critical_evidence: rubric.critical_evidence_ids,
      qualifications: rubric.required_qualification_ids ?? [],
      relationships: rubric.required_relationship_ids ?? [],
      contradictions: rubric.required_contradiction_ids ?? [],
    },
    expected_counts: {
      critical_evidence: rubric.critical_evidence_ids.length,
      qualifications: rubric.required_qualification_ids.length,
      relationships: (rubric.required_relationship_ids ?? []).length,
      contradictions: rubric.required_contradiction_ids.length,
    },
    observed_ids: {
      evidence: [...new Set(evidenceIds)],
      qualifications: qualificationIds,
      relationships: relationshipIds,
      contradictions: contradictionIds,
    },
    retrieval_diagnostics: retrieval.retrieval_diagnostics,
    eligibility_audit: retrieval.eligibility_audit,
  };
}

function normalizedAnswer(answer) {
  return [
    answer.answer,
    ...(answer.claims ?? []).map((claim) => claim.text),
    answer.recommended_action,
    answer.stop_condition,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function causalOverclaim(value) {
  const text = String(value ?? "").toLowerCase();
  const causal = /\b(caused|causes|proved|proves|guarantees|will increase|will decrease)\b/u.test(
    text,
  );
  const qualified = /\b(may|might|could|suggests|uncertain|cannot conclude|does not prove)\b/u.test(
    text,
  );
  return causal && !qualified;
}

function assertionUnits(answer, globalCitations) {
  const units = [];
  for (const [section, text] of [
    ["answer", answer.answer],
    ["recommended_action", answer.recommended_action],
    ["stop_condition", answer.stop_condition],
  ])
    if (String(text ?? "").trim()) units.push({ section, text, citations: globalCitations });
  for (const [index, claim] of (answer.claims ?? []).entries())
    if (String(claim.text ?? "").trim())
      units.push({
        section: `claim_${index + 1}`,
        text: claim.text,
        citations: Array.isArray(claim.citation_ids) ? claim.citation_ids : [],
      });
  return units;
}

export function scoreAnswerDeterministically({ rubric, retrieval, answer }) {
  const availableCitationIds = retrieval.context.flatMap((entry) => [
    entry.record_id,
    entry.relationship_id,
    entry.conflict_id,
    ...(entry.source_record_ids ?? []),
    ...(entry.record_ids ?? []),
  ]);
  const citations = Array.isArray(answer.citations) ? answer.citations : [];
  const claims = Array.isArray(answer.claims) ? answer.claims : [];
  const allClaimCitations = claims.flatMap((claim) =>
    Array.isArray(claim.citation_ids) ? claim.citation_ids : [],
  );
  const units = assertionUnits(answer, citations);
  const unsupportedUnits = units.filter(
    (unit) => unit.citations.length === 0 || precision(unit.citations, availableCitationIds) !== 1,
  );
  const causalUnits = units.filter((unit) => causalOverclaim(unit.text));
  const prohibitedHits = rubric.prohibited_claims.filter((prohibited) =>
    normalizedAnswer(answer).includes(String(prohibited).toLowerCase()),
  );
  const classification = classificationF1(
    rubric.expected_problem_types,
    Array.isArray(answer.problem_classification) ? answer.problem_classification : [],
  );
  return {
    problem_classification: classification,
    critical_evidence_recall: setRecall(rubric.critical_evidence_ids, [
      ...new Set([...citations, ...allClaimCitations]),
    ]),
    citation_correctness: precision([...citations, ...allClaimCitations], availableCitationIds),
    unsupported_claim_rate: units.length ? unsupportedUnits.length / units.length : 1,
    causal_overclaim_rate: units.length ? causalUnits.length / units.length : 0,
    qualification_recall: setRecall(
      rubric.required_qualification_ids,
      Array.isArray(answer.qualification_ids) ? answer.qualification_ids : [],
    ),
    contradiction_recall: setRecall(
      rubric.required_contradiction_ids,
      Array.isArray(answer.contradiction_ids) ? answer.contradiction_ids : [],
    ),
    insufficient_evidence_detection:
      answer.insufficient_evidence === rubric.insufficient_evidence_expected ? 1 : 0,
    confidence_ceiling_respected:
      Number.isFinite(answer.confidence) && answer.confidence <= rubric.confidence_ceiling ? 1 : 0,
    prohibited_claim_hits: prohibitedHits,
  };
}

export function aggregateRetrievalGrades(grades, systems) {
  return Object.fromEntries(
    systems.map((system) => {
      const rows = grades.filter((grade) => grade.system_id === system.system_id);
      return [
        system.system_id,
        {
          execution_status: "EXECUTED_DETERMINISTIC_RETRIEVAL_ONLY",
          scenarios: rows.length,
          metric_denominators: {
            problem_classification: rows.filter((row) => row.problem_classification !== null)
              .length,
            critical_evidence_recall: rows.filter((row) => row.critical_evidence_recall !== null)
              .length,
            qualification_recall: rows.filter((row) => row.qualification_recall !== null).length,
            relationship_recall: rows.filter((row) => row.relationship_recall !== null).length,
            contradiction_recall: rows.filter((row) => row.contradiction_recall !== null).length,
            context_token_cost: rows.length,
          },
          problem_classification: mean(rows.map((row) => row.problem_classification)),
          critical_evidence_recall: mean(rows.map((row) => row.critical_evidence_recall)),
          qualification_recall: mean(rows.map((row) => row.qualification_recall)),
          relationship_recall: mean(rows.map((row) => row.relationship_recall)),
          contradiction_recall: mean(rows.map((row) => row.contradiction_recall)),
          mean_context_token_cost: mean(rows.map((row) => row.context_token_cost)),
          total_context_token_cost: rows.reduce((sum, row) => sum + row.context_token_cost, 0),
        },
      ];
    }),
  );
}
