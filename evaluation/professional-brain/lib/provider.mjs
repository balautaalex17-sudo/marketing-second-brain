import { readText, sha256 } from "./io.mjs";
import path from "node:path";
import { benchmarkRoot } from "./io.mjs";

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function providerConfiguration(environment = process.env) {
  const authorized = String(environment.PB_BENCHMARK_AUTHORIZED).toLowerCase() === "true";
  const provider = environment.PB_BENCHMARK_PROVIDER ?? "openai-compatible-chat";
  const baseUrl = environment.PB_BENCHMARK_BASE_URL;
  const apiKey = environment.PB_BENCHMARK_API_KEY;
  const answerModel = environment.PB_BENCHMARK_MODEL;
  const graderModel = environment.PB_BENCHMARK_GRADER_MODEL;
  const repeatedGrades = Math.max(2, positiveInteger(environment.PB_BENCHMARK_REPEATED_GRADES, 2));
  const blockers = [];
  if (!authorized) blockers.push("PB_BENCHMARK_AUTHORIZED_IS_NOT_TRUE");
  if (!baseUrl) blockers.push("PB_BENCHMARK_BASE_URL_MISSING");
  if (!apiKey) blockers.push("PB_BENCHMARK_API_KEY_MISSING");
  if (!answerModel) blockers.push("PB_BENCHMARK_MODEL_MISSING");
  if (!graderModel) blockers.push("PB_BENCHMARK_GRADER_MODEL_MISSING");
  if (provider !== "openai-compatible-chat") blockers.push("UNSUPPORTED_PROVIDER_ADAPTER");
  return {
    authorized,
    executable: blockers.length === 0,
    provider,
    baseUrl,
    apiKey,
    answerModel,
    graderModel,
    repeatedGrades,
    blockers,
  };
}

export function safeModelConfigurationManifest(configuration) {
  let endpointIdentity = null;
  if (configuration.baseUrl)
    try {
      const endpoint = new URL(configuration.baseUrl);
      endpoint.username = "";
      endpoint.password = "";
      endpoint.search = "";
      endpoint.hash = "";
      endpointIdentity = endpoint.toString();
    } catch {
      endpointIdentity = "CONFIGURED_INVALID_URL";
    }
  return {
    manifest_version: "1.0",
    authorization_required: true,
    authorization_present: configuration.authorized,
    execution_status: configuration.executable ? "AUTHORIZED_CONFIGURATION_FOUND" : "NOT_EXECUTED",
    provider_adapter: configuration.provider,
    endpoint_configured: Boolean(configuration.baseUrl),
    endpoint_identity: endpointIdentity,
    credential_configured: Boolean(configuration.apiKey),
    answer_model: configuration.answerModel ?? null,
    grader_model: configuration.graderModel ?? null,
    repeated_grades: configuration.repeatedGrades,
    independent_expected_rubric: true,
    grader_model_distinct_from_answer_model:
      configuration.answerModel && configuration.graderModel
        ? configuration.answerModel !== configuration.graderModel
        : null,
    system_label_omitted_from_model_and_grader_payloads: true,
    inference_blinding_guaranteed: false,
    same_model_mitigation: "INDEPENDENT_EXPECTED_RUBRIC_AND_REPEATED_VALIDATION",
    blockers: configuration.blockers,
    credential_value_recorded: false,
  };
}

export function blindContext(context) {
  const blindedFields = new Set(["rank", "score", "retrieval_mode", "source_kind", "artifact"]);

  return context.map((entry) =>
    Object.fromEntries(Object.entries(entry).filter(([key]) => !blindedFields.has(key))),
  );
}

function completionUrl(baseUrl) {
  const normalized = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return new URL("chat/completions", normalized).toString();
}

function messageText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content))
    return content.map((part) => (typeof part === "string" ? part : (part.text ?? ""))).join("");
  return "";
}

function parseJsonObject(text) {
  const trimmed = text.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/iu, "")
    .replace(/\s*```$/u, "")
    .trim();
  const first = unfenced.indexOf("{");
  const last = unfenced.lastIndexOf("}");
  if (first === -1 || last < first) throw new Error("Model did not return a JSON object");
  return JSON.parse(unfenced.slice(first, last + 1));
}

async function chatCompletion({ configuration, model, messages, temperature = 0 }) {
  const response = await fetch(completionUrl(configuration.baseUrl), {
    method: "POST",
    headers: {
      authorization: `Bearer ${configuration.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature,
      response_format: { type: "json_object" },
    }),
  });
  if (!response.ok) {
    const errorBody = (await response.text()).slice(0, 500);
    throw new Error(`Provider request failed (${response.status}): ${errorBody}`);
  }
  const payload = await response.json();
  const text = messageText(payload.choices?.[0]?.message?.content);
  return {
    parsed: parseJsonObject(text),
    raw_text: text,
    provider_response_id: payload.id ?? null,
    usage: payload.usage ?? null,
  };
}

function validateAnswer(answer) {
  const required = [
    "problem_classification",
    "answer",
    "claims",
    "citations",
    "qualification_ids",
    "contradiction_ids",
    "insufficient_evidence",
    "confidence",
    "recommended_action",
    "stop_condition",
  ];
  const missing = required.filter((field) => !(field in answer));
  if (missing.length) throw new Error(`Model answer missing fields: ${missing.join(", ")}`);
  if (!Array.isArray(answer.problem_classification))
    throw new Error("problem_classification must be an array");
  if (!Array.isArray(answer.claims) || !Array.isArray(answer.citations))
    throw new Error("claims and citations must be arrays");
  if (!Number.isFinite(answer.confidence) || answer.confidence < 0 || answer.confidence > 1)
    throw new Error("confidence must be between 0 and 1");
  return answer;
}

export async function generateAnswer({ configuration, scenario, retrieval }) {
  const systemPrompt = await readText(path.join(benchmarkRoot, "prompts", "answer-system.txt"));
  const userPayload = {
    scenario_id: scenario.scenario_id,
    business_context: scenario.prompt.business_context,
    question: scenario.prompt.question,
    retrieved_context: blindContext(retrieval.context),
  };
  const completion = await chatCompletion({
    configuration,
    model: configuration.answerModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify(userPayload) },
    ],
  });
  return { ...completion, parsed: validateAnswer(completion.parsed) };
}

function validateGrade(grade) {
  const metrics = [
    "problem_classification",
    "critical_evidence_use",
    "qualification_recall",
    "contradiction_recall",
    "citation_correctness",
    "unsupported_claim_control",
    "causal_overclaim_control",
    "context_transfer_control",
    "insufficient_evidence_detection",
    "economic_alignment",
    "action_usefulness",
    "confidence_calibration",
  ];
  for (const metric of metrics)
    if (!Number.isInteger(grade[metric]) || grade[metric] < 0 || grade[metric] > 2)
      throw new Error(`Invalid grader metric ${metric}`);
  if (!Array.isArray(grade.failure_reasons)) throw new Error("failure_reasons must be an array");
  if (
    !Number.isFinite(grade.grader_confidence) ||
    grade.grader_confidence < 0 ||
    grade.grader_confidence > 1
  )
    throw new Error("grader_confidence must be between 0 and 1");
  return grade;
}

export async function gradeAnswer({
  configuration,
  scenario,
  retrieval,
  rubric,
  answer,
  repetition,
}) {
  const systemPrompt = await readText(path.join(benchmarkRoot, "prompts", "grader-system.txt"));
  const blindAnswerId = sha256(
    `${scenario.scenario_id}:${JSON.stringify(answer)}:${repetition}`,
  ).slice(0, 16);
  const graderPayload = {
    blind_answer_id: blindAnswerId,
    scenario: scenario.prompt,
    retrieved_context: blindContext(retrieval.context),
    expected_rubric: rubric,
    model_answer: answer,
    validation_repetition: repetition,
  };
  const completion = await chatCompletion({
    configuration,
    model: configuration.graderModel,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: JSON.stringify(graderPayload) },
    ],
  });
  return {
    ...completion,
    blind_answer_id: blindAnswerId,
    parsed: validateGrade(completion.parsed),
  };
}
