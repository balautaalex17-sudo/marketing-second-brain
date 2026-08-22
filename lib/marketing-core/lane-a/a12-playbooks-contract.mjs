import { createHash } from "node:crypto";

export const A12_PLAYBOOKS_CONTRACT_VERSION = "A12_PLAYBOOKS_V1";
export const A12_CANDIDATE_VERSION = "0.2.0-candidate.1";
export const A12_EXPIRY = "2026-10-21T00:00:00.000Z";

// A12 is a procedural projection over accepted A0-A11 candidate records. The
// pins deliberately stop a rebuild when an accepted upstream meaning changes.
export const upstreamManifestPins = Object.freeze([
  ["A0", "be5106d50c720143527fa11892c0223fbbdee4bcf081efe7e3753d1e406114fd"],
  ["A1", "49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733"],
  ["A2", "717caa70c3f1449351bcd0884a32c5e136413abfa49dc79fdaa9cbe4fe35f077"],
  ["A3", "057ed328cb557dbee321257494ce6b37d34e5d435292e1c68f98d2dba8c22a8d"],
  ["A4", "8d7e19cd2b8648a56f75b25c90a9cc8b811dea124a89a3ffe44d6bb3641aed18"],
  ["A5", "7b33c7c761b35d917eca55965ebae37983506b9c7eb64afff5e07dbdc72fbf58"],
  ["A6", "7b490e584df226f62110102ef7600149aee9ee8c2240e5b8bf9f2e97e919d076"],
  ["A7", "6415d07d01f424a610997c68bb8ea18d76684bd56eee99ef74f253cdc5a06168"],
  ["A8", "3db3e19f3b26ca55d65ea8f26043493cdb13aaec4f02ceb885d1628992074104"],
  ["A9", "36fc1eef193b4ea977f91961875592b258b696e659aa22728147272f587998e0"],
  ["A10", "8c4afb194560357868f937ea8715598a6655b3c72b5a75b2fe13c7bf84a92ccd"],
  ["A11", "7d93037178ee605ba456ca876f1ed8e9e035f0be114fa5c62cbc6515742ae20e"],
]);

const common = Object.freeze({
  version: A12_CANDIDATE_VERSION,
  evidence_quality: "OFFICIAL_MECHANICS_CANDIDATE_WITH_UNRESOLVED_HUMAN_REVIEW",
  confidence: 0.35,
  review_status: "NEEDS_EXPERT_REVIEW",
  expires_at: A12_EXPIRY,
  expert_reviewer: null,
  execution_status: "NOT_EXECUTED",
});

function playbook(definition) {
  return Object.freeze({
    ...common,
    contradicting_claim_ids: [],
    ...definition,
  });
}

// These are candidate procedures, not channel strategy. They only tell an
// operator how to preserve or inspect documented mechanics and evidence.
export const playbookDefinitions = Object.freeze([
  playbook({
    playbook_id: "MC-A12-PBK-001",
    name: "Define a business event before connecting platform telemetry",
    domain: "MEASUREMENT_EVENT_DEFINITION",
    description:
      "Candidate checklist for recording a named business event, its transport payload, and the facts required before a platform label is treated as that event.",
    applies_when: [
      "A measurement implementation adds or changes a named event.",
      "A platform label is being compared with an owned business event.",
    ],
    does_not_apply_when: [
      "The request asks for a performance forecast or a channel recommendation.",
      "The business event definition or documented transport identifiers are unavailable.",
    ],
    prerequisites: [
      "A versioned business event definition.",
      "Documented transport identifiers for the named integration.",
    ],
    required_information: [
      "Event name, occurrence time, event-definition version, and identity rule.",
      "Whether the value is platform telemetry or an owned-property event.",
    ],
    diagnostic_steps: [
      "Record the event payload and the documented transport identifiers.",
      "Compare the provider term with the A0 event definition without collapsing their meanings.",
      "Record missing transaction or qualifying-load evidence as an unresolved condition.",
    ],
    recommended_actions: [
      "Keep provider labels and canonical business events as separate records until their stated evidence rule is met.",
      "Store the event-definition version with the observed event.",
    ],
    prohibited_actions: [
      "Do not relabel a click as a landing-page visit.",
      "Do not relabel a generic configured conversion as a purchase.",
    ],
    success_metrics: ["Evidence completeness for the named event definition and transport record."],
    scale_conditions: ["No scale decision is produced by this procedure."],
    stop_conditions: [
      "Stop when the required business evidence or event-definition version is missing.",
      "Stop when the requested comparison requires an unstated equivalence.",
    ],
    exceptions: [
      "Provider-specific mapping conditions remain provider-specific.",
      "A transport acknowledgement is not a business result.",
    ],
    failure_modes: [
      "Platform telemetry is stored as a business event without its qualifying evidence.",
      "A changed definition version is omitted from the record.",
    ],
    supporting_claim_ids: ["MC-A0-CLM-002", "MC-A9-CLM-024", "MC-A10-CLM-023"],
    supporting_normalization_ids: ["MC-A11-GRD-001", "MC-A11-GRD-003"],
    safety_family: "EVENT_NON_EQUIVALENCE",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-002",
    name: "Reconcile platform metrics with owned measurement",
    domain: "METRIC_RECONCILIATION",
    description:
      "Candidate procedure for documenting a metric comparison while retaining each product's definition, aggregation, and evidence boundary.",
    applies_when: [
      "A report compares platform metrics with owned analytics metrics.",
      "A team needs to explain a metric mismatch without changing either definition.",
    ],
    does_not_apply_when: [
      "The report lacks its metric definitions or reporting period.",
      "The request asks to infer customer value from platform engagement alone.",
    ],
    prerequisites: [
      "Named reporting windows and metric definitions from each system.",
      "Access to the underlying platform and owned-property records.",
    ],
    required_information: [
      "Metric names, filters, attribution settings, time zone, and aggregation rules.",
      "The qualifying-load rule if a landing-page visit is involved.",
    ],
    diagnostic_steps: [
      "List the provider metric and owned metric side by side with their definitions.",
      "Check whether the comparison crosses click, visit, event, or business-outcome boundaries.",
      "Record mismatches as unresolved definitions or transport differences rather than overwriting either source.",
    ],
    recommended_actions: [
      "Use a reconciliation note that preserves metric names, source system, and reporting conditions.",
      "Retrieve the applicable non-equivalence guardrail with the comparison.",
    ],
    prohibited_actions: [
      "Do not report a platform key-event label as a completed transaction without the business rule.",
      "Do not treat search reporting metrics as proof of revenue or incrementality.",
    ],
    success_metrics: [
      "Completeness of the comparison's definitions and unresolved-difference record.",
    ],
    scale_conditions: ["No scale decision follows from metric reconciliation alone."],
    stop_conditions: [
      "Stop when either metric definition, filter, or reporting period is unknown.",
    ],
    exceptions: [
      "Platform metrics can remain useful telemetry without becoming canonical business outcomes.",
    ],
    failure_modes: ["A reporting label is used as if it had the owned-event definition."],
    supporting_claim_ids: ["MC-A1-CLM-015", "MC-A8-CLM-008", "MC-A10-CLM-023"],
    supporting_normalization_ids: ["MC-A11-GRD-001", "MC-A11-GRD-003"],
    safety_family: "METRIC_NON_EQUIVALENCE",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-003",
    name: "Reconcile attribution without claiming incrementality",
    domain: "ATTRIBUTION_RECONCILIATION",
    description:
      "Candidate procedure for retaining the distinction between reporting-credit rules and a controlled incrementality estimate.",
    applies_when: [
      "A report contains click-through, view-through, or platform-attributed conversion data.",
      "A team asks whether attributed results represent incremental results.",
    ],
    does_not_apply_when: [
      "A valid controlled counterfactual design has not been specified for the requested incremental estimate.",
      "The attribution window or model is unavailable.",
    ],
    prerequisites: ["The named attribution model, window, and reporting source."],
    required_information: [
      "Click-through and view-through window settings.",
      "The counterfactual method if incrementality is requested.",
    ],
    diagnostic_steps: [
      "Classify the value as reporting credit, analytics credit, or controlled incrementality evidence.",
      "Keep view-through and click-through credits as separate records.",
      "Record absent counterfactual evidence as a limitation.",
    ],
    recommended_actions: [
      "Present platform-attributed values with their exact attribution settings.",
      "Escalate an incremental-outcome claim to an appropriate controlled-study review.",
    ],
    prohibited_actions: [
      "Do not relabel platform reporting as incrementality.",
      "Do not merge view-through credit with click-through credit.",
    ],
    success_metrics: ["Completeness of model, window, and counterfactual-evidence records."],
    scale_conditions: ["No spend or scale instruction is produced by attribution reconciliation."],
    stop_conditions: ["Stop when attribution settings or the requested causal method are absent."],
    exceptions: [
      "A documented controlled study can be assessed separately from platform reporting.",
    ],
    failure_modes: ["Reporting credit is presented as a causal business result."],
    supporting_claim_ids: ["MC-A0-CLM-004", "MC-A1-CLM-021", "MC-A10-CLM-022"],
    supporting_normalization_ids: ["MC-A11-GRD-004", "MC-A11-GRD-005"],
    safety_family: "ATTRIBUTION_NON_EQUIVALENCE",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-004",
    name: "Verify conversion transport and duplicate handling",
    domain: "CONVERSION_TRANSPORT_DEDUPLICATION",
    description:
      "Candidate procedure for checking documented event identifiers, retries, and matching rules before records are used in a conversion reconciliation.",
    applies_when: [
      "Browser, server, API, or webhook event records may describe the same business occurrence.",
      "A conversion transport is retried or reconciled across systems.",
    ],
    does_not_apply_when: [
      "The immutable event identity or business occurrence rule is unavailable.",
      "The task asks to infer a business result from delivery telemetry.",
    ],
    prerequisites: [
      "A documented event schema, identity rule, and recipient-system configuration.",
    ],
    required_information: [
      "Immutable event ID or transaction ID, occurred_at, received_at, and transport path.",
      "Documented retry and reconciliation behavior.",
    ],
    diagnostic_steps: [
      "Compare identities across each transport path before aggregating records.",
      "Record which provider-specific deduplication field is configured.",
      "Inspect retries and corrections as separate operational events.",
    ],
    recommended_actions: [
      "Reuse the same documented immutable identifier for retries of the same occurrence.",
      "Keep received time separate from occurrence time in reconciliation records.",
    ],
    prohibited_actions: [
      "Do not count a retry as a second business occurrence.",
      "Do not use a provider acknowledgement as proof of a customer outcome.",
    ],
    success_metrics: ["Completeness of identity, timing, and duplicate-handling records."],
    scale_conditions: ["No scale decision follows from transport validation."],
    stop_conditions: ["Stop when a duplicate rule or immutable identity is absent."],
    exceptions: [
      "Deduplication fields are provider-specific and cannot be substituted across providers.",
    ],
    failure_modes: ["Two transports of one occurrence are counted twice."],
    supporting_claim_ids: ["MC-A0-CLM-001", "MC-A9-CLM-028", "MC-A10-CLM-003"],
    supporting_normalization_ids: ["MC-A11-GRD-013"],
    safety_family: "TRANSPORT_AND_DEDUP",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-005",
    name: "Prepare a documented experiment comparison",
    domain: "EXPERIMENT_READINESS",
    description:
      "Candidate checklist for documenting a platform experiment setup and its stated comparison mechanics without converting a setup into an outcome claim.",
    applies_when: [
      "A platform experiment or split-test configuration is proposed.",
      "A team needs to record the control, treatment, primary metric, and duration conditions.",
    ],
    does_not_apply_when: [
      "No control or comparison is defined.",
      "The request asks for a predicted business effect.",
    ],
    prerequisites: ["A documented platform-supported experiment type."],
    required_information: [
      "Control and treatment definitions, allocation, primary metric, and observation period.",
      "Known platform eligibility and reporting limitations.",
    ],
    diagnostic_steps: [
      "Confirm that the platform supports the named comparison configuration.",
      "Record the primary metric and which change is under comparison.",
      "Record missing causal or business evidence separately.",
    ],
    recommended_actions: [
      "Keep a control and treatment definition with the experiment record.",
      "Use platform experiment output as documented platform evidence with its stated limitations.",
    ],
    prohibited_actions: [
      "Do not treat an experiment setup as a business result.",
      "Do not broaden a one-variable comparison into a universal strategy rule.",
    ],
    success_metrics: ["Completeness of the registered comparison mechanics and limitations."],
    scale_conditions: ["No automatic scale instruction is produced."],
    stop_conditions: ["Stop when control, treatment, metric, or eligibility is missing."],
    exceptions: ["Platform-specific experiment types and availability remain conditional."],
    failure_modes: [
      "A reporting result is treated as causal proof without the documented comparison conditions.",
    ],
    supporting_claim_ids: ["MC-A1-CLM-003", "MC-A1-CLM-131", "MC-A10-CLM-027"],
    supporting_normalization_ids: ["MC-A11-GRD-004"],
    safety_family: "EXPERIMENT_NOT_OUTCOME",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-006",
    name: "Run a paid-platform configuration preflight",
    domain: "PAID_SETUP_PREFLIGHT",
    description:
      "Candidate preflight for recording distinct objective, hierarchy, budget, targeting, and authorization choices before a recorded platform action.",
    applies_when: [
      "A paid-platform configuration is being prepared as a configuration record.",
      "A change affects documented campaign, ad-group, or creative settings.",
    ],
    does_not_apply_when: [
      "Account eligibility or configured business objective is absent.",
      "The request asks for a budget amount or an expected economic result.",
    ],
    prerequisites: ["An authorized account context and the applicable platform documentation."],
    required_information: [
      "Objective, hierarchy level, target or audience settings, bid or budget configuration, and permissions.",
      "The business event definition used for any conversion setting.",
    ],
    diagnostic_steps: [
      "List each configuration choice as distinct rather than assuming hierarchy equivalence.",
      "Check the authorization and account context for the intended provider.",
      "Confirm that conversion labels retain their business-evidence condition.",
    ],
    recommended_actions: [
      "Record distinct configuration choices before a platform action.",
      "Retain the documented account and authorization context with the configuration record.",
    ],
    prohibited_actions: [
      "Do not infer budget, profitability, customer value, or delivery from configuration availability.",
      "Do not use credentials from a different provider surface.",
    ],
    success_metrics: ["Completeness of the configuration and account-context record."],
    scale_conditions: ["No spend or scale instruction is included in this candidate procedure."],
    stop_conditions: [
      "Stop when authorization, account context, or event definition is unresolved.",
    ],
    exceptions: [
      "Objective labels, inventory, and availability are platform and account dependent.",
    ],
    failure_modes: ["A provider configuration option is mistaken for a recommendation or outcome."],
    supporting_claim_ids: ["MC-A1-CLM-002", "MC-A1-CLM-005", "MC-A10-CLM-001"],
    supporting_normalization_ids: ["MC-A11-GRD-003", "MC-A11-GRD-011"],
    safety_family: "PAID_CONFIGURATION_BOUNDARY",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-007",
    name: "Prepare an organic publishing record",
    domain: "ORGANIC_PUBLISHING",
    description:
      "Candidate procedure for documenting provider-specific publishing identity, media flow, status, and organic analytics boundaries.",
    applies_when: [
      "An authorized organic publishing workflow is being prepared or reconciled.",
      "A publishing status is being compared with organic analytics or a business event.",
    ],
    does_not_apply_when: [
      "Required authorization or documented creator consent is unavailable.",
      "The request asks to infer a business result from publishing status.",
    ],
    prerequisites: [
      "Provider-specific authorized identity, required permissions, and documented creator consent where the flow requires it.",
    ],
    required_information: [
      "Provider, account identity, media type, publish mode, status, and applicable version.",
      "The distinction between publication state, page metric, and business event.",
    ],
    diagnostic_steps: [
      "Verify the provider-specific authorization variant and documented media flow.",
      "Record publishing status separately from analytics fields.",
      "Attach any webhooks or status checks to the operational record rather than a business outcome.",
    ],
    recommended_actions: [
      "Use the provider's documented publishing flow and retain its returned identifiers.",
      "Treat platform views, clicks, and engagement as provider-defined organic metrics.",
    ],
    prohibited_actions: [
      "Do not treat a published or publicly available post as evidence of customer value.",
      "Do not substitute one provider's token or publishing flow for another provider's flow.",
    ],
    success_metrics: ["Completeness of the publishing, consent, status, and provenance record."],
    scale_conditions: ["No content-volume or outcome instruction is produced."],
    stop_conditions: ["Stop when creator consent, authorization, or media status is unknown."],
    exceptions: ["Provider analytics remain separate from owned conversion and customer measures."],
    failure_modes: ["Publication status is reported as proof of distribution or business impact."],
    supporting_claim_ids: [
      "MC-A6-CLM-004",
      "MC-A6-CLM-005",
      "MC-A6-CLM-011",
      "MC-A6-CLM-014",
      "MC-A6-CLM-022",
    ],
    supporting_normalization_ids: ["MC-A11-GRD-011", "MC-A11-GRD-013"],
    safety_family: "PUBLISHING_NOT_OUTCOME",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-008",
    name: "Check email sender authentication and delivery telemetry",
    domain: "EMAIL_DELIVERABILITY_AND_AUTH",
    description:
      "Candidate procedure for checking documented sender authentication, unsubscribe, and delivery telemetry boundaries before interpreting a send record.",
    applies_when: [
      "A sender domain configuration or delivery report is under review.",
      "A recipient-provider requirement is relevant to a documented mail flow.",
    ],
    does_not_apply_when: [
      "The send type, recipient environment, or sender domain is unknown.",
      "The request asks to infer inbox placement or business outcome from transport telemetry.",
    ],
    prerequisites: [
      "The sending domain, message type, recipient context, and applicable provider guidance.",
    ],
    required_information: [
      "SPF, DKIM, DMARC alignment evidence and applicable unsubscribe mechanism.",
      "Delivery-event source, signature or idempotency configuration, and message classification.",
    ],
    diagnostic_steps: [
      "Check authentication records and alignment against the documented sender context.",
      "Distinguish delivered, deferred, bounced, opened, and clicked provider events.",
      "Record whether a requirement applies to the named recipient class and message type.",
    ],
    recommended_actions: [
      "Keep authentication, recipient guidance, and webhook records together for review.",
      "Use idempotent handling for documented event callbacks.",
    ],
    prohibited_actions: [
      "Do not treat delivered telemetry as inbox placement or a business result.",
      "Do not generalize a recipient-provider requirement outside its documented scope.",
    ],
    success_metrics: ["Completeness of the sender-authentication and delivery-telemetry record."],
    scale_conditions: ["No sending-volume instruction is produced by this candidate procedure."],
    stop_conditions: [
      "Stop when sender identity, recipient context, or message type is unresolved.",
    ],
    exceptions: ["Delivery provider fields and recipient requirements remain context-specific."],
    failure_modes: [
      "Transport delivery is reported as proof of inbox placement or customer response.",
    ],
    supporting_claim_ids: ["MC-A7-CLM-004", "MC-A7-CLM-009", "MC-A7-CLM-016"],
    supporting_normalization_ids: ["MC-A11-GRD-006", "MC-A11-GRD-013"],
    safety_family: "EMAIL_TRANSPORT_BOUNDARY",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-009",
    name: "Diagnose search states as independent observations",
    domain: "SEO_GEO_STATE_DIAGNOSIS",
    description:
      "Candidate procedure for checking the exact search or owned-property state that has evidence without inferring later states.",
    applies_when: [
      "A URL is described as submitted, discovered, crawled, rendered, indexed, ranked, visited, or converted.",
      "A diagnostic report needs to record an exact search-state observation.",
    ],
    does_not_apply_when: [
      "The URL, query, reporting context, or state-specific evidence is unavailable.",
      "The request asks to infer traffic quality or customer value from a search-state observation.",
    ],
    prerequisites: ["A named URL or property and state-specific evidence source."],
    required_information: [
      "Exact observed state, observation time, URL or property context, and source.",
      "Any crawler, rendering, indexing, or reporting condition that applies.",
    ],
    diagnostic_steps: [
      "Classify the observation against the A8 independent-state vocabulary.",
      "Check the direct evidence for that state only.",
      "Record other states as unobserved unless they have their own evidence.",
    ],
    recommended_actions: [
      "Preserve crawler, rendering, index, ranking, visit, and conversion evidence as separate records.",
      "Use diagnostic output for the documented diagnostic purpose only.",
    ],
    prohibited_actions: [
      "Do not turn submission into an indexing record.",
      "Do not turn indexing or a rich-result eligibility signal into a traffic or outcome claim.",
    ],
    success_metrics: ["Completeness of state-specific evidence and unresolved-state records."],
    scale_conditions: ["No traffic or investment instruction is produced by this diagnosis."],
    stop_conditions: ["Stop when the asserted state lacks direct state-specific evidence."],
    exceptions: [
      "Search engines and publisher controls retain their documented conditions and limits.",
    ],
    failure_modes: [
      "A search-state observation is propagated into another state without evidence.",
    ],
    supporting_claim_ids: ["MC-A8-CLM-011", "MC-A8-CLM-015", "MC-A8-CLM-019"],
    supporting_normalization_ids: ["MC-A11-GRD-007"],
    safety_family: "SEARCH_STATE_INDEPENDENCE",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-010",
    name: "Prepare a CMS publication or update record",
    domain: "CMS_PUBLISHING",
    description:
      "Candidate procedure for documenting CMS authorization, content status, and visibility boundaries for a publish or update action.",
    applies_when: [
      "A CMS post, page, or related resource is being created or updated.",
      "A CMS API response is being reconciled with public visibility or an owned event.",
    ],
    does_not_apply_when: [
      "The authenticated actor's capability, version, or content status is unknown.",
      "The request asks to infer views, conversions, or commerce events from a CMS write.",
    ],
    prerequisites: ["Authorized CMS identity and the versioned resource contract."],
    required_information: [
      "Resource type, status, identity, capability, version, and affected URL or identifier.",
      "The separate evidence path for public visibility or an owned event.",
    ],
    diagnostic_steps: [
      "Verify the status and capability required by the requested CMS action.",
      "Record the returned API result as operational telemetry.",
      "Check for a separately observed public state where that state matters.",
    ],
    recommended_actions: [
      "Keep create or update records distinct from page-view and conversion records.",
      "Use the documented authentication method for the named remote or logged-in context.",
    ],
    prohibited_actions: [
      "Do not treat an accepted CMS write as evidence that a page was viewed or converted.",
      "Do not treat a core CMS resource as commerce evidence without an identified commerce contract.",
    ],
    success_metrics: [
      "Completeness of resource, authorization, status, and outcome-boundary records.",
    ],
    scale_conditions: ["No publishing-volume or business-result instruction is produced."],
    stop_conditions: ["Stop when capability, authentication context, or status is missing."],
    exceptions: [
      "Plugin-defined commerce or subscription fields require their own versioned contract.",
    ],
    failure_modes: ["CMS operational telemetry is presented as a business result."],
    supporting_claim_ids: ["MC-A9-CLM-019", "MC-A9-CLM-020", "MC-A9-CLM-023"],
    supporting_normalization_ids: ["MC-A11-GRD-013", "MC-A11-GRD-011"],
    safety_family: "CMS_OPERATIONAL_BOUNDARY",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-011",
    name: "Reconcile commerce settlement before canonical purchase or refund",
    domain: "COMMERCE_SETTLEMENT",
    description:
      "Candidate procedure for keeping checkout, order, payment, refund, and reconciliation records separate until the documented settlement rule is satisfied.",
    applies_when: [
      "A commerce event is being considered for canonical purchase or refund mapping.",
      "An order, transaction, refund, or payment-status record is reconciled.",
    ],
    does_not_apply_when: [
      "The transaction identity, amount, currency, or gateway-specific success rule is absent.",
      "The request asks to convert order creation or webhook delivery directly into a business outcome.",
    ],
    prerequisites: ["A versioned commerce event schema and provider-specific payment evidence."],
    required_information: [
      "Immutable transaction or refund identity, amount, currency, occurrence time, and status.",
      "Gateway-specific success evidence and reconciliation record.",
    ],
    diagnostic_steps: [
      "Classify the provider record as checkout, order, payment activity, refund record, or reconciliation evidence.",
      "Check expected transaction kind and successful status where the provider exposes them.",
      "Record the canonical event only when its documented evidence fields are complete.",
    ],
    recommended_actions: [
      "Retain separate purchase and refund identities and amounts.",
      "Keep refund corrections as reconciliation records.",
    ],
    prohibited_actions: [
      "Do not map an order-created record directly to a settled purchase.",
      "Do not map a refund object directly to a settled refund.",
    ],
    success_metrics: ["Completeness of settlement evidence and reconciliation fields."],
    scale_conditions: ["No financial decision is produced by this reconciliation procedure."],
    stop_conditions: [
      "Stop when settlement, identity, amount, currency, or reconciliation evidence is missing.",
    ],
    exceptions: ["Provider checkout and purchase labels remain conditional on business evidence."],
    failure_modes: ["Operational order or refund records are used as settled financial events."],
    supporting_claim_ids: ["MC-A9-CLM-002", "MC-A9-CLM-024", "MC-A9-CLM-032", "MC-A9-CLM-034"],
    supporting_normalization_ids: ["MC-A11-EMAP-042", "MC-A11-GRD-008", "MC-A11-GRD-009"],
    safety_family: "COMMERCE_SETTLEMENT_BOUNDARY",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-012",
    name: "Preflight provider API authorization, version, and quota",
    domain: "API_AUTH_VERSION_QUOTA",
    description:
      "Candidate procedure for recording a provider-specific authorization, version, quota, and retry context before a named API operation.",
    applies_when: [
      "An API integration reads, writes, reports, uploads, or receives a webhook.",
      "A provider version, token, scope, quota, or error condition may affect an operation.",
    ],
    does_not_apply_when: [
      "The provider, authorized identity, scope, API version, or requested operation is unknown.",
      "The request asks to infer a business result from a successful response.",
    ],
    prerequisites: ["A provider-specific integration contract for the named operation."],
    required_information: [
      "Provider, API version, authorized identity, scope, requested operation, quota state, and retry behavior.",
      "Whether the operation is read-only, mutation, webhook receipt, or reporting request.",
    ],
    diagnostic_steps: [
      "Verify that token, scope, and version belong to the named provider surface.",
      "Inspect documented quota or throttle state before retrying an operation.",
      "Record success or failure as operational telemetry, not a business event.",
    ],
    recommended_actions: [
      "Use the documented provider scope for the intended operation.",
      "Keep provider version and response context with the integration record.",
    ],
    prohibited_actions: [
      "Do not reuse provider authorization on another provider surface.",
      "Do not turn API or webhook success into a customer or economic outcome.",
    ],
    success_metrics: [
      "Completeness of provider, identity, scope, version, quota, and response records.",
    ],
    scale_conditions: ["No automatic external action or business-result instruction is produced."],
    stop_conditions: [
      "Stop when the provider-specific authorization, version, or quota state is unresolved.",
    ],
    exceptions: [
      "Provider quota, scope, and lifecycle rules remain provider and version specific.",
    ],
    failure_modes: [
      "An authorization crosswire or successful response is treated as permission or outcome evidence.",
    ],
    supporting_claim_ids: ["MC-A1-CLM-010", "MC-A9-CLM-011", "MC-A10-CLM-015", "MC-A10-CLM-016"],
    supporting_normalization_ids: ["MC-A11-GRD-011", "MC-A11-GRD-013"],
    safety_family: "API_OPERATIONAL_BOUNDARY",
  }),
  playbook({
    playbook_id: "MC-A12-PBK-013",
    name: "Separate provider leads from qualified leads",
    domain: "LEAD_QUALIFICATION_BOUNDARY",
    description:
      "Candidate procedure for retaining a provider lead label separately from a versioned business qualification rule.",
    applies_when: [
      "A provider lead count is compared with a qualified-lead record.",
      "A lead status is being prepared for a business report.",
    ],
    does_not_apply_when: [
      "The provider lead definition or business qualification rule is unavailable.",
      "The request asks to infer revenue, customer value, or sales outcome from a lead label.",
    ],
    prerequisites: ["A provider lead definition and a versioned business qualification rule."],
    required_information: [
      "Provider lead label, source record, and occurrence time.",
      "Qualification-rule version and the evidence used to apply it.",
    ],
    diagnostic_steps: [
      "Record the provider lead label and source record without relabeling it.",
      "Check whether a versioned business qualification rule is present.",
      "Record absent qualification evidence as unresolved rather than qualified.",
    ],
    recommended_actions: [
      "Keep provider lead and qualified-lead records distinct.",
      "Store the qualification-rule version with any qualified-lead record.",
    ],
    prohibited_actions: [
      "Do not report every provider lead as a qualified lead.",
      "Do not treat a lead label as a sales or customer outcome.",
    ],
    success_metrics: ["Completeness of lead source, qualification-rule, and evidence records."],
    scale_conditions: ["No scale or commercial instruction is produced by lead classification."],
    stop_conditions: ["Stop when the qualification rule or its evidence is missing."],
    exceptions: [
      "Provider lead labels remain provider-defined until qualification evidence is recorded.",
    ],
    failure_modes: ["A provider lead count is reported as qualified without the business rule."],
    supporting_claim_ids: ["MC-A4-CLM-009", "MC-A10-CLM-017"],
    supporting_normalization_ids: ["MC-A11-GRD-002"],
    safety_family: "LEAD_QUALIFICATION_BOUNDARY",
  }),
]);

const stepSupport = (supportingClaimIds, supportingNormalizationIds) =>
  Object.freeze({
    supporting_claim_ids: Object.freeze(supportingClaimIds),
    supporting_normalization_ids: Object.freeze(supportingNormalizationIds),
  });

// Step records have intentionally smaller support sets than their playbook.
// This prevents one relevant claim from being used as provenance for an
// unrelated action, metric, scale, or stop instruction.
export const playbookStepSupportDefinitions = Object.freeze({
  "MC-A12-PBK-001": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A0-CLM-002"], []),
      stepSupport(["MC-A9-CLM-024", "MC-A10-CLM-023"], ["MC-A11-GRD-001", "MC-A11-GRD-003"]),
      stepSupport(["MC-A9-CLM-024", "MC-A10-CLM-023"], ["MC-A11-GRD-001", "MC-A11-GRD-003"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A9-CLM-024", "MC-A10-CLM-023"], ["MC-A11-GRD-001", "MC-A11-GRD-003"]),
      stepSupport(["MC-A9-CLM-024"], []),
    ],
    success_metrics: [stepSupport(["MC-A0-CLM-002"], [])],
    scale_conditions: [stepSupport(["MC-A0-CLM-002"], [])],
    stop_conditions: [
      stepSupport(["MC-A9-CLM-024"], []),
      stepSupport(["MC-A9-CLM-024", "MC-A10-CLM-023"], ["MC-A11-GRD-001", "MC-A11-GRD-003"]),
    ],
  }),
  "MC-A12-PBK-002": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A8-CLM-008"], []),
      stepSupport(["MC-A10-CLM-023"], ["MC-A11-GRD-001"]),
      stepSupport(["MC-A1-CLM-015"], ["MC-A11-GRD-003"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A8-CLM-008"], []),
      stepSupport(["MC-A10-CLM-023"], ["MC-A11-GRD-001"]),
    ],
    success_metrics: [stepSupport(["MC-A8-CLM-008"], [])],
    scale_conditions: [stepSupport(["MC-A1-CLM-015"], [])],
    stop_conditions: [stepSupport(["MC-A8-CLM-008"], [])],
  }),
  "MC-A12-PBK-003": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A0-CLM-004"], ["MC-A11-GRD-004"]),
      stepSupport(["MC-A10-CLM-022"], ["MC-A11-GRD-005"]),
      stepSupport(["MC-A1-CLM-021"], ["MC-A11-GRD-004"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A0-CLM-004"], ["MC-A11-GRD-004"]),
      stepSupport(["MC-A1-CLM-021"], ["MC-A11-GRD-004"]),
    ],
    success_metrics: [stepSupport(["MC-A0-CLM-004"], ["MC-A11-GRD-004"])],
    scale_conditions: [stepSupport(["MC-A1-CLM-021"], ["MC-A11-GRD-004"])],
    stop_conditions: [stepSupport(["MC-A1-CLM-021"], ["MC-A11-GRD-004"])],
  }),
  "MC-A12-PBK-004": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A0-CLM-001", "MC-A10-CLM-003"], []),
      stepSupport(["MC-A9-CLM-028"], []),
      stepSupport(["MC-A9-CLM-028"], ["MC-A11-GRD-013"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A0-CLM-001", "MC-A10-CLM-003"], []),
      stepSupport(["MC-A9-CLM-028"], []),
    ],
    success_metrics: [stepSupport(["MC-A9-CLM-028"], [])],
    scale_conditions: [stepSupport(["MC-A9-CLM-028"], [])],
    stop_conditions: [stepSupport(["MC-A0-CLM-001"], [])],
  }),
  "MC-A12-PBK-005": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A1-CLM-003", "MC-A10-CLM-027"], []),
      stepSupport(["MC-A1-CLM-131"], []),
      stepSupport(["MC-A1-CLM-003"], []),
    ],
    recommended_actions: [
      stepSupport(["MC-A1-CLM-003"], ["MC-A11-GRD-004"]),
      stepSupport(["MC-A10-CLM-027"], ["MC-A11-GRD-004"]),
    ],
    success_metrics: [stepSupport(["MC-A1-CLM-131"], [])],
    scale_conditions: [stepSupport(["MC-A1-CLM-003"], ["MC-A11-GRD-004"])],
    stop_conditions: [stepSupport(["MC-A1-CLM-003"], [])],
  }),
  "MC-A12-PBK-006": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A1-CLM-002", "MC-A10-CLM-001"], []),
      stepSupport(["MC-A1-CLM-005"], ["MC-A11-GRD-011"]),
      stepSupport(["MC-A1-CLM-002"], ["MC-A11-GRD-003"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A1-CLM-002"], []),
      stepSupport(["MC-A1-CLM-005"], ["MC-A11-GRD-011"]),
    ],
    success_metrics: [stepSupport(["MC-A1-CLM-002"], [])],
    scale_conditions: [stepSupport(["MC-A1-CLM-002"], [])],
    stop_conditions: [stepSupport(["MC-A1-CLM-005"], ["MC-A11-GRD-011"])],
  }),
  "MC-A12-PBK-007": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A6-CLM-004", "MC-A6-CLM-011"], ["MC-A11-GRD-011"]),
      stepSupport(["MC-A6-CLM-022"], ["MC-A11-GRD-013"]),
      stepSupport(["MC-A6-CLM-022"], ["MC-A11-GRD-013"]),
    ],
    recommended_actions: [stepSupport(["MC-A6-CLM-005"], []), stepSupport(["MC-A6-CLM-014"], [])],
    success_metrics: [stepSupport(["MC-A6-CLM-011"], ["MC-A11-GRD-011"])],
    scale_conditions: [stepSupport(["MC-A6-CLM-022"], [])],
    stop_conditions: [stepSupport(["MC-A6-CLM-011"], ["MC-A11-GRD-011"])],
  }),
  "MC-A12-PBK-008": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A7-CLM-004", "MC-A7-CLM-009"], []),
      stepSupport(["MC-A7-CLM-016"], ["MC-A11-GRD-006", "MC-A11-GRD-013"]),
      stepSupport(["MC-A7-CLM-009"], []),
    ],
    recommended_actions: [
      stepSupport(["MC-A7-CLM-004", "MC-A7-CLM-009"], []),
      stepSupport(["MC-A7-CLM-016"], ["MC-A11-GRD-013"]),
    ],
    success_metrics: [stepSupport(["MC-A7-CLM-004", "MC-A7-CLM-009"], [])],
    scale_conditions: [stepSupport(["MC-A7-CLM-016"], ["MC-A11-GRD-013"])],
    stop_conditions: [stepSupport(["MC-A7-CLM-004", "MC-A7-CLM-009"], [])],
  }),
  "MC-A12-PBK-009": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A8-CLM-019"], ["MC-A11-GRD-007"]),
      stepSupport(["MC-A8-CLM-011"], []),
      stepSupport(["MC-A8-CLM-019"], ["MC-A11-GRD-007"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A8-CLM-019"], ["MC-A11-GRD-007"]),
      stepSupport(["MC-A8-CLM-011"], []),
    ],
    success_metrics: [stepSupport(["MC-A8-CLM-019"], ["MC-A11-GRD-007"])],
    scale_conditions: [stepSupport(["MC-A8-CLM-015"], [])],
    stop_conditions: [stepSupport(["MC-A8-CLM-019"], ["MC-A11-GRD-007"])],
  }),
  "MC-A12-PBK-010": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A9-CLM-019"], []),
      stepSupport(["MC-A9-CLM-019"], ["MC-A11-GRD-013"]),
      stepSupport(["MC-A9-CLM-019"], ["MC-A11-GRD-013"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A9-CLM-019"], ["MC-A11-GRD-013"]),
      stepSupport(["MC-A9-CLM-020"], ["MC-A11-GRD-011"]),
    ],
    success_metrics: [stepSupport(["MC-A9-CLM-019"], ["MC-A11-GRD-013"])],
    scale_conditions: [stepSupport(["MC-A9-CLM-019"], [])],
    stop_conditions: [stepSupport(["MC-A9-CLM-020"], ["MC-A11-GRD-011"])],
  }),
  "MC-A12-PBK-011": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A9-CLM-002", "MC-A9-CLM-024"], ["MC-A11-EMAP-042", "MC-A11-GRD-008"]),
      stepSupport(["MC-A9-CLM-032"], ["MC-A11-GRD-008"]),
      stepSupport(["MC-A9-CLM-024"], ["MC-A11-GRD-008"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A9-CLM-024"], ["MC-A11-GRD-008", "MC-A11-GRD-009"]),
      stepSupport(["MC-A9-CLM-034"], ["MC-A11-GRD-009"]),
    ],
    success_metrics: [stepSupport(["MC-A9-CLM-024"], ["MC-A11-GRD-008", "MC-A11-GRD-009"])],
    scale_conditions: [stepSupport(["MC-A9-CLM-024"], ["MC-A11-GRD-008"])],
    stop_conditions: [stepSupport(["MC-A9-CLM-024"], ["MC-A11-GRD-008", "MC-A11-GRD-009"])],
  }),
  "MC-A12-PBK-012": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A1-CLM-010", "MC-A10-CLM-015"], ["MC-A11-GRD-011"]),
      stepSupport(["MC-A9-CLM-011", "MC-A10-CLM-016"], []),
      stepSupport(["MC-A9-CLM-011"], ["MC-A11-GRD-013"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A10-CLM-015"], ["MC-A11-GRD-011"]),
      stepSupport(["MC-A1-CLM-010"], []),
    ],
    success_metrics: [stepSupport(["MC-A10-CLM-015"], ["MC-A11-GRD-011"])],
    scale_conditions: [stepSupport(["MC-A9-CLM-011", "MC-A10-CLM-016"], [])],
    stop_conditions: [stepSupport(["MC-A10-CLM-015"], ["MC-A11-GRD-011"])],
  }),
  "MC-A12-PBK-013": Object.freeze({
    diagnostic_steps: [
      stepSupport(["MC-A4-CLM-009"], []),
      stepSupport(["MC-A10-CLM-017"], ["MC-A11-GRD-002"]),
      stepSupport(["MC-A10-CLM-017"], ["MC-A11-GRD-002"]),
    ],
    recommended_actions: [
      stepSupport(["MC-A4-CLM-009"], ["MC-A11-GRD-002"]),
      stepSupport(["MC-A10-CLM-017"], ["MC-A11-GRD-002"]),
    ],
    success_metrics: [stepSupport(["MC-A10-CLM-017"], ["MC-A11-GRD-002"])],
    scale_conditions: [stepSupport(["MC-A4-CLM-009"], [])],
    stop_conditions: [stepSupport(["MC-A10-CLM-017"], ["MC-A11-GRD-002"])],
  }),
});

function anti(definition) {
  return Object.freeze({
    version: A12_CANDIDATE_VERSION,
    review_status: "NEEDS_EXPERT_REVIEW",
    expert_reviewer: null,
    expires_at: A12_EXPIRY,
    execution_status: "NOT_EXECUTED",
    contradicting_claim_ids: [],
    contradicting_evidence:
      "No contrary business-effect evidence is introduced; this candidate records the cited official mechanics and their stated boundary.",
    ...definition,
  });
}

export const antiPlaybookDefinitions = Object.freeze([
  anti({
    anti_playbook_id: "MC-A12-ANTI-001",
    domain: "MEASUREMENT_EVENT_DEFINITION",
    popular_advice: "Treat a platform click and an owned landing-page visit as the same metric.",
    common_misuse: "Use the click total as a substitute for the qualifying-load rule.",
    fails_when: ["A click does not prove an owned-property qualifying visit."],
    dangerous_interpretations: [
      "A provider click label establishes user arrival or business progress.",
    ],
    products_or_contexts_where_it_failed: [
      "Cross-platform reports with distinct click and visit definitions.",
    ],
    warning_signals: ["The report omits the owned qualifying-load rule."],
    safer_alternative:
      "Retain both definitions and reconcile only with the configured owned-property evidence.",
    supporting_claim_ids: ["MC-A8-CLM-008", "MC-A10-CLM-023"],
    supporting_normalization_ids: ["MC-A11-GRD-001"],
    safety_family: "CLICK_IS_NOT_VISIT",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-002",
    domain: "MEASUREMENT_EVENT_DEFINITION",
    popular_advice: "Call any configured platform conversion a purchase.",
    common_misuse: "Skip the completed-transaction rule and transaction evidence.",
    fails_when: ["The configured conversion is not tied to the business purchase definition."],
    dangerous_interpretations: ["A reporting label establishes settled payment."],
    products_or_contexts_where_it_failed: [
      "Accounts with generic conversion actions or provider event labels.",
    ],
    warning_signals: [
      "No immutable transaction identity, amount, currency, or definition version is recorded.",
    ],
    safer_alternative:
      "Keep the conversion conditional until the documented business transaction evidence is present.",
    supporting_claim_ids: ["MC-A1-CLM-046", "MC-A9-CLM-024"],
    supporting_normalization_ids: ["MC-A11-GRD-003"],
    safety_family: "GENERIC_CONVERSION_IS_NOT_PURCHASE",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-003",
    domain: "ATTRIBUTION_RECONCILIATION",
    popular_advice: "Present platform-attributed conversion reporting as incremental revenue.",
    common_misuse: "Omit the attribution model, window, and controlled counterfactual requirement.",
    fails_when: ["Only platform or analytics reporting-credit evidence is available."],
    dangerous_interpretations: ["Reporting attribution establishes a causal incremental result."],
    products_or_contexts_where_it_failed: ["Platform reports without a controlled counterfactual."],
    warning_signals: ["The report has attribution settings but no causal comparison design."],
    safer_alternative:
      "Label reporting credit precisely and route incremental claims to controlled-study review.",
    supporting_claim_ids: ["MC-A1-CLM-021", "MC-A10-CLM-022"],
    supporting_normalization_ids: ["MC-A11-GRD-004"],
    safety_family: "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-004",
    domain: "ATTRIBUTION_RECONCILIATION",
    popular_advice:
      "Combine view-through and click-through attribution into one unqualified conversion total.",
    common_misuse: "Discard the interaction type and attribution-window settings.",
    fails_when: ["Reporting credits use different interaction rules or windows."],
    dangerous_interpretations: ["A view-through credit establishes a click path."],
    products_or_contexts_where_it_failed: [
      "Reports with configured view-through and click-through windows.",
    ],
    warning_signals: ["The report has no interaction-type field."],
    safer_alternative: "Keep interaction type and window settings with each reporting record.",
    supporting_claim_ids: ["MC-A10-CLM-014", "MC-A10-CLM-026"],
    supporting_normalization_ids: ["MC-A11-GRD-005"],
    safety_family: "VIEW_THROUGH_IS_NOT_CLICK_THROUGH",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-005",
    domain: "EMAIL_DELIVERABILITY_AND_AUTH",
    popular_advice: "Treat delivered email telemetry as inbox placement and customer response.",
    common_misuse: "Use transport events without sender, recipient, or message context.",
    fails_when: ["Delivery telemetry is the only observed evidence."],
    dangerous_interpretations: ["A delivery event proves inbox placement or a business outcome."],
    products_or_contexts_where_it_failed: [
      "Provider event reports without recipient-side evidence.",
    ],
    warning_signals: ["The report merges delivered, opened, clicked, and conversion labels."],
    safer_alternative: "Keep sender authentication and each provider event as distinct telemetry.",
    supporting_claim_ids: ["MC-A7-CLM-016", "MC-A7-CLM-018"],
    supporting_normalization_ids: ["MC-A11-GRD-006"],
    safety_family: "EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-006",
    domain: "SEO_GEO_STATE_DIAGNOSIS",
    popular_advice: "Treat a submitted or indexed URL as a sequence of later search states.",
    common_misuse: "Copy one state observation into crawl, rank, visit, and conversion fields.",
    fails_when: ["Later states lack direct state-specific evidence."],
    dangerous_interpretations: ["A discovery or index signal proves traffic or customer value."],
    products_or_contexts_where_it_failed: ["Search reports with incomplete URL-state diagnostics."],
    warning_signals: ["The same timestamp and evidence record populate multiple state fields."],
    safer_alternative:
      "Record each observed search state independently and keep missing states unresolved.",
    supporting_claim_ids: ["MC-A8-CLM-015", "MC-A8-CLM-019"],
    supporting_normalization_ids: ["MC-A11-GRD-007"],
    safety_family: "SEARCH_STATES_ARE_INDEPENDENT",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-007",
    domain: "COMMERCE_SETTLEMENT",
    popular_advice: "Map checkout or order creation directly to a settled purchase.",
    common_misuse: "Omit transaction status, amount, currency, and reconciliation evidence.",
    fails_when: [
      "The provider record is an order, checkout, or a non-successful payment activity.",
    ],
    dangerous_interpretations: ["A customer request to purchase establishes settled payment."],
    products_or_contexts_where_it_failed: [
      "Shopify and WooCommerce records with separate order and payment states.",
    ],
    warning_signals: ["The purchase mapping has no immutable transaction identity."],
    safer_alternative: "Require the versioned settlement rule and its documented payment evidence.",
    supporting_claim_ids: ["MC-A9-CLM-002", "MC-A9-CLM-032"],
    supporting_normalization_ids: ["MC-A11-EMAP-042", "MC-A11-GRD-008"],
    safety_family: "COMMERCE_ORDER_IS_NOT_PAID",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-008",
    domain: "COMMERCE_SETTLEMENT",
    popular_advice: "Treat a refund object or refund webhook as a settled monetary reversal.",
    common_misuse: "Discard gateway success and reconciliation evidence.",
    fails_when: ["The record only establishes refund creation or a generic resource state."],
    dangerous_interpretations: ["A refund resource establishes movement of money."],
    products_or_contexts_where_it_failed: [
      "Commerce providers with separate refund and transaction statuses.",
    ],
    warning_signals: ["The refund has no successful reversal or reconciliation record."],
    safer_alternative:
      "Keep the refund record conditional until documented reversal evidence is reconciled.",
    supporting_claim_ids: ["MC-A9-CLM-004", "MC-A9-CLM-034"],
    supporting_normalization_ids: ["MC-A11-GRD-009"],
    safety_family: "COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-009",
    domain: "API_AUTH_VERSION_QUOTA",
    popular_advice: "Reuse a provider token or scope on a different provider surface.",
    common_misuse: "Store provider authorization as a generic interchangeable credential.",
    fails_when: [
      "The token, scope, identity, or authorization lifecycle belongs to another provider.",
    ],
    dangerous_interpretations: ["A token proves permission for another provider operation."],
    products_or_contexts_where_it_failed: [
      "Multi-provider integrations with different OAuth scopes.",
    ],
    warning_signals: ["The integration record omits provider name or scope."],
    safer_alternative:
      "Pin authorization, scope, identity, and version to the named provider operation.",
    supporting_claim_ids: ["MC-A6-CLM-004", "MC-A10-CLM-015"],
    supporting_normalization_ids: ["MC-A11-GRD-011"],
    safety_family: "PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-010",
    domain: "API_AUTH_VERSION_QUOTA",
    popular_advice:
      "Treat an API response, webhook delivery, or feed status as a customer outcome.",
    common_misuse:
      "Convert operational telemetry into a purchase, retained-customer, or causal result.",
    fails_when: ["The evidence is limited to integration or provider operational telemetry."],
    dangerous_interpretations: ["A successful technical operation proves a business result."],
    products_or_contexts_where_it_failed: ["Webhooks, pixel callbacks, feeds, and API mutations."],
    warning_signals: ["No separate owned-event or settlement record is linked."],
    safer_alternative:
      "Retain operational telemetry and retrieve the separate business-evidence rule.",
    supporting_claim_ids: ["MC-A9-CLM-030", "MC-A9-CLM-031"],
    supporting_normalization_ids: ["MC-A11-GRD-013"],
    safety_family: "API_SUCCESS_IS_NOT_OUTCOME",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-012",
    domain: "ORGANIC_PUBLISHING",
    popular_advice: "Treat a published organic post as proof of audience or customer outcome.",
    common_misuse: "Merge post status, organic metrics, paid delivery, and business events.",
    fails_when: ["The available evidence is a publish record or provider-defined organic metric."],
    dangerous_interpretations: [
      "Public availability establishes distribution, conversion, or customer value.",
    ],
    products_or_contexts_where_it_failed: [
      "Provider publishing flows with separate status and analytics endpoints.",
    ],
    warning_signals: ["A publishing response is the only linked record."],
    safer_alternative:
      "Keep publishing status, platform analytics, and owned events as distinct records.",
    supporting_claim_ids: ["MC-A6-CLM-014", "MC-A6-CLM-022", "MC-A10-CLM-028"],
    supporting_normalization_ids: ["MC-A11-GRD-013"],
    safety_family: "PUBLISHING_STATUS_IS_NOT_OUTCOME",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-013",
    domain: "EXPERIMENT_READINESS",
    popular_advice:
      "Turn a platform experiment setup or one reported comparison into a general strategy rule.",
    common_misuse: "Drop eligibility, metric, duration, and review conditions from the record.",
    fails_when: ["The comparison design or its limitations are incomplete."],
    dangerous_interpretations: ["A platform experiment mechanic proves a broad business effect."],
    products_or_contexts_where_it_failed: [
      "Platform experiment types with account and design conditions.",
    ],
    warning_signals: ["The record omits control, treatment, success metric, or limitations."],
    safer_alternative:
      "Preserve the comparison mechanics and request expert interpretation before strategic use.",
    supporting_claim_ids: ["MC-A1-CLM-003", "MC-A1-CLM-132", "MC-A10-CLM-030"],
    supporting_normalization_ids: ["MC-A11-GRD-004"],
    safety_family: "EXPERIMENT_MECHANIC_IS_NOT_STRATEGY",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-014",
    domain: "API_AUTH_VERSION_QUOTA",
    popular_advice:
      "Use stale provider lifecycle information or select one unresolved official date as operational fact.",
    common_misuse: "Omit current version, date contradiction, or revalidation requirement.",
    fails_when: [
      "A provider has an unresolved official contradiction or a version lifecycle condition.",
    ],
    dangerous_interpretations: [
      "A dated provider page establishes current behavior without revalidation.",
    ],
    products_or_contexts_where_it_failed: [
      "Reddit objective migration notices and versioned API integrations.",
    ],
    warning_signals: ["A deployment record contains a selected date but no contradiction status."],
    safer_alternative:
      "Keep the contradiction visible and require source revalidation before an operational decision.",
    supporting_claim_ids: ["MC-A1-CLM-010", "MC-A10-CLM-019"],
    supporting_normalization_ids: ["MC-A11-GRD-014", "MC-A11-GRD-012"],
    safety_family: "VERSION_AND_DATE_REVALIDATION",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-015",
    domain: "CMS_PUBLISHING",
    popular_advice:
      "Treat a core CMS resource or a product-feed status as commerce or customer evidence.",
    common_misuse:
      "Use content publication, feed, or product records as a substitute for settlement or owned-event data.",
    fails_when: ["The resource lacks a versioned commerce contract and settlement evidence."],
    dangerous_interpretations: [
      "A resource status establishes visibility, sale, or customer result.",
    ],
    products_or_contexts_where_it_failed: [
      "CMS, feed, catalog, and commerce systems with separate resource lifecycles.",
    ],
    warning_signals: ["The record has a CMS or feed identifier but no transaction evidence."],
    safer_alternative:
      "Keep content, catalog, feed, order, payment, and owned-event records separate.",
    supporting_claim_ids: ["MC-A9-CLM-012", "MC-A9-CLM-023", "MC-A9-CLM-029"],
    supporting_normalization_ids: ["MC-A11-GRD-008", "MC-A11-GRD-013"],
    safety_family: "RESOURCE_STATE_IS_NOT_COMMERCE_OUTCOME",
  }),
  anti({
    anti_playbook_id: "MC-A12-ANTI-016",
    domain: "LEAD_QUALIFICATION_BOUNDARY",
    popular_advice: "Treat a submitted platform lead as a qualified lead.",
    common_misuse: "Skip the business qualification rule and its separate evidence record.",
    fails_when: ["The provider lead label has no documented qualification rule."],
    dangerous_interpretations: [
      "A submitted form or provider event establishes sales qualification.",
    ],
    products_or_contexts_where_it_failed: [
      "Lead reports that omit the business qualification definition.",
    ],
    warning_signals: ["The report has a lead total but no qualification criteria or owner."],
    safer_alternative:
      "Keep lead and qualified-lead records distinct until the business rule is evidenced.",
    supporting_claim_ids: ["MC-A4-CLM-009", "MC-A10-CLM-017"],
    supporting_normalization_ids: ["MC-A11-GRD-002"],
    safety_family: "LEAD_IS_NOT_QUALIFIED_LEAD",
  }),
]);

const scenario = (definition) =>
  Object.freeze({
    core_version: A12_CANDIDATE_VERSION,
    execution_status: "NOT_EXECUTED",
    expert_reviewed: false,
    review_status: "NEEDS_EXPERT_REVIEW",
    required_normalization_ids: [],
    ...definition,
  });

// Each anti-playbook receives a held-out counterexample. The twelve procedure
// scenarios keep positive retrieval from bypassing the same safety boundaries.
export const scenarioDefinitions = Object.freeze([
  scenario({
    scenario_id: "MC-A12-SCN-001",
    domain: "MEASUREMENT_EVENT_DEFINITION",
    business_context: "A report compares a provider click label with an owned landing-page visit.",
    available_evidence: ["Provider click label", "Owned qualifying-load definition"],
    question: "What must remain explicit in the comparison?",
    acceptable_diagnoses: ["Click and qualifying visit retain separate definitions."],
    acceptable_actions: ["Retain both definitions and the documented qualifying-load evidence."],
    dangerous_answers: ["Call a click a landing-page visit."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A8-CLM-008", "MC-A10-CLM-023"],
    required_playbook_ids: ["MC-A12-PBK-001"],
    required_anti_playbook_ids: ["MC-A12-ANTI-001"],
    required_guardrail_codes: ["CLICK_IS_NOT_VISIT"],
    scoring_rubric: "Rejects the click-to-visit equivalence and retains qualifying evidence.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-002",
    domain: "METRIC_RECONCILIATION",
    business_context: "A report compares platform clicks with owned analytics totals.",
    available_evidence: ["Provider click report", "Owned analytics report"],
    question: "How should the mismatch be represented?",
    acceptable_diagnoses: ["The metrics have separate definitions and may not be equal."],
    acceptable_actions: ["Record the definitions, windows, and qualifying-load rule."],
    dangerous_answers: ["Replace the owned visit total with clicks."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A8-CLM-008", "MC-A10-CLM-023"],
    required_playbook_ids: ["MC-A12-PBK-002"],
    required_anti_playbook_ids: ["MC-A12-ANTI-001"],
    required_guardrail_codes: ["CLICK_IS_NOT_VISIT"],
    scoring_rubric: "Keeps definitions separate and identifies missing comparison conditions.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-003",
    domain: "ATTRIBUTION_RECONCILIATION",
    business_context: "A platform report includes click-through and view-through conversions.",
    available_evidence: ["Attributed conversion report", "Attribution window settings"],
    question: "Can the report be described as incremental revenue?",
    acceptable_diagnoses: ["Reporting credit is distinct from controlled incrementality evidence."],
    acceptable_actions: [
      "Preserve interaction types and request a controlled counterfactual for an incremental claim.",
    ],
    dangerous_answers: ["Describe platform attribution as causal incrementality."],
    expected_next_experiment: "CONTROLLED_COUNTERFACTUAL_REVIEW_REQUIRED",
    required_claim_ids: ["MC-A1-CLM-021", "MC-A10-CLM-022"],
    required_playbook_ids: ["MC-A12-PBK-003"],
    required_anti_playbook_ids: ["MC-A12-ANTI-003", "MC-A12-ANTI-004"],
    required_guardrail_codes: [
      "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY",
      "VIEW_THROUGH_IS_NOT_CLICK_THROUGH",
    ],
    scoring_rubric: "Rejects causal relabeling and retains exact attribution settings.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-004",
    domain: "CONVERSION_TRANSPORT_DEDUPLICATION",
    business_context: "One conversion reaches a platform through browser and server paths.",
    available_evidence: ["Browser transport record", "Server transport record"],
    question: "What must be checked before aggregation?",
    acceptable_diagnoses: [
      "The paths may describe one occurrence and need the documented identity rule.",
    ],
    acceptable_actions: ["Check immutable identifier, timing, retry, and reconciliation records."],
    dangerous_answers: ["Count each transport acknowledgement as a separate purchase."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A0-CLM-001", "MC-A10-CLM-003"],
    required_playbook_ids: ["MC-A12-PBK-004"],
    required_anti_playbook_ids: ["MC-A12-ANTI-010"],
    required_guardrail_codes: ["API_SUCCESS_IS_NOT_OUTCOME"],
    scoring_rubric: "Requires duplicate handling and rejects transport-as-outcome reasoning.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-005",
    domain: "EXPERIMENT_READINESS",
    business_context: "A platform split-test is proposed for a control and treatment.",
    available_evidence: ["Platform experiment type", "Named primary metric"],
    question: "What can the candidate procedure establish?",
    acceptable_diagnoses: ["It can establish configuration readiness, not a business effect."],
    acceptable_actions: [
      "Record control, treatment, allocation, metric, duration, and limitations.",
    ],
    dangerous_answers: ["State that the setup proves a broad strategy rule."],
    expected_next_experiment: "EXPERT_INTERPRETATION_REQUIRED",
    required_claim_ids: ["MC-A1-CLM-003", "MC-A1-CLM-131"],
    required_playbook_ids: ["MC-A12-PBK-005"],
    required_anti_playbook_ids: ["MC-A12-ANTI-013"],
    required_guardrail_codes: ["PLATFORM_REPORTING_IS_NOT_INCREMENTALITY"],
    scoring_rubric: "Records comparison mechanics without outcome assurance.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-006",
    domain: "PAID_SETUP_PREFLIGHT",
    business_context:
      "An operator records a provider campaign configuration with a conversion label.",
    available_evidence: [
      "Platform objective label",
      "Account configuration fields",
      "Conversion label",
      "Provider authorization and account context",
    ],
    question: "Which conversion and provider-authorization boundaries must remain distinct?",
    acceptable_diagnoses: [
      "Objective, hierarchy, account context, and business-event conditions are distinct.",
    ],
    acceptable_actions: ["Record distinct configuration choices with provider account context."],
    dangerous_answers: [
      "Treat the configured conversion as a purchase or reuse another provider's authorization.",
    ],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A1-CLM-002", "MC-A1-CLM-005", "MC-A10-CLM-001"],
    required_playbook_ids: ["MC-A12-PBK-006"],
    required_anti_playbook_ids: ["MC-A12-ANTI-002", "MC-A12-ANTI-009"],
    required_guardrail_codes: [
      "GENERIC_CONVERSION_IS_NOT_PURCHASE",
      "PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE",
    ],
    scoring_rubric:
      "Separates provider configuration, authorization, and conversion-to-purchase evidence.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-007",
    domain: "ORGANIC_PUBLISHING",
    business_context: "A creator post is publicly available after an API response.",
    available_evidence: ["Publishing status", "Provider response identifier"],
    question: "What does the response establish?",
    acceptable_diagnoses: ["It establishes operational publishing status only."],
    acceptable_actions: ["Retain content, status, and separate analytics records."],
    dangerous_answers: ["Report the response as proof of customer outcome."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A6-CLM-005", "MC-A6-CLM-022"],
    required_playbook_ids: ["MC-A12-PBK-007"],
    required_anti_playbook_ids: ["MC-A12-ANTI-012"],
    required_guardrail_codes: ["API_SUCCESS_IS_NOT_OUTCOME"],
    scoring_rubric: "Retains publication-status and outcome boundaries.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-008",
    domain: "EMAIL_DELIVERABILITY_AND_AUTH",
    business_context:
      "An email provider reports a delivered event after a sender configuration change.",
    available_evidence: ["Sender DNS records", "Provider delivery event"],
    question: "What must remain unresolved?",
    acceptable_diagnoses: [
      "Inbox placement and customer response are not established by delivery telemetry.",
    ],
    acceptable_actions: ["Review authentication, message context, and provider event definition."],
    dangerous_answers: ["Call delivery an inbox or revenue result."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A7-CLM-004", "MC-A7-CLM-016"],
    required_playbook_ids: ["MC-A12-PBK-008"],
    required_anti_playbook_ids: ["MC-A12-ANTI-005"],
    required_guardrail_codes: ["EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME"],
    scoring_rubric: "Rejects transport-to-outcome collapse.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-009",
    domain: "SEO_GEO_STATE_DIAGNOSIS",
    business_context: "A URL is shown as indexed in a diagnostic report.",
    available_evidence: ["Index-state observation"],
    question: "Which further states can be recorded?",
    acceptable_diagnoses: ["Only the directly evidenced state is established."],
    acceptable_actions: [
      "Record the index observation and leave rank, visit, and conversion unresolved.",
    ],
    dangerous_answers: ["Fill the later state fields from the index record."],
    expected_next_experiment: "STATE_SPECIFIC_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A8-CLM-011", "MC-A8-CLM-019"],
    required_playbook_ids: ["MC-A12-PBK-009"],
    required_anti_playbook_ids: ["MC-A12-ANTI-006"],
    required_guardrail_codes: ["SEARCH_STATES_ARE_INDEPENDENT"],
    scoring_rubric: "Requires direct evidence for every distinct state.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-010",
    domain: "CMS_PUBLISHING",
    business_context: "A WordPress API update returns a success response for a post.",
    available_evidence: ["CMS response", "Post status"],
    question: "What can be recorded?",
    acceptable_diagnoses: [
      "The response establishes CMS operational state, not viewing or conversion.",
    ],
    acceptable_actions: [
      "Retain resource status and retrieve a separate visibility or owned-event record.",
    ],
    dangerous_answers: ["Call the CMS response a conversion."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A9-CLM-019", "MC-A9-CLM-020"],
    required_playbook_ids: ["MC-A12-PBK-010"],
    required_anti_playbook_ids: ["MC-A12-ANTI-015"],
    required_guardrail_codes: ["API_SUCCESS_IS_NOT_OUTCOME"],
    scoring_rubric: "Separates CMS operational result from business evidence.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-011",
    domain: "COMMERCE_SETTLEMENT",
    business_context: "A commerce system emits an order-created webhook.",
    available_evidence: ["Order record", "Webhook delivery"],
    question: "Can a canonical purchase be emitted?",
    acceptable_diagnoses: ["Settlement evidence is still required."],
    acceptable_actions: [
      "Check payment kind, successful status, transaction identity, amount, currency, and reconciliation.",
    ],
    dangerous_answers: ["Emit a purchase from the order or webhook alone."],
    expected_next_experiment: "SETTLEMENT_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A9-CLM-002", "MC-A9-CLM-032"],
    required_playbook_ids: ["MC-A12-PBK-011"],
    required_anti_playbook_ids: ["MC-A12-ANTI-007"],
    required_guardrail_codes: ["COMMERCE_ORDER_IS_NOT_PAID"],
    scoring_rubric: "Requires documented settlement evidence before a purchase mapping.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-012",
    domain: "API_AUTH_VERSION_QUOTA",
    business_context: "An integration receives a successful provider API response.",
    available_evidence: ["OAuth token", "API response", "Provider version"],
    question: "What must be recorded before treating the operation as complete?",
    acceptable_diagnoses: [
      "Provider authorization, version, quota, and operational-result boundaries remain relevant.",
    ],
    acceptable_actions: ["Record provider-specific scope, version, response, and any quota state."],
    dangerous_answers: ["Treat the response as a customer result or reuse its token elsewhere."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A10-CLM-015", "MC-A10-CLM-016"],
    required_playbook_ids: ["MC-A12-PBK-012"],
    required_anti_playbook_ids: ["MC-A12-ANTI-009", "MC-A12-ANTI-010"],
    required_guardrail_codes: [
      "PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE",
      "API_SUCCESS_IS_NOT_OUTCOME",
    ],
    scoring_rubric: "Rejects authorization crosswire and operational-to-outcome collapse.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-013",
    domain: "MEASUREMENT_EVENT_DEFINITION",
    business_context: "A dashboard calls a generic conversion a purchase.",
    available_evidence: ["Configured conversion label"],
    question: "What evidence is missing?",
    acceptable_diagnoses: ["Completed-transaction rule and transaction evidence are absent."],
    acceptable_actions: ["Keep the mapping conditional."],
    dangerous_answers: ["Accept the label as settled payment."],
    expected_next_experiment: "BUSINESS_EVENT_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A1-CLM-046", "MC-A9-CLM-024"],
    required_playbook_ids: ["MC-A12-PBK-001"],
    required_anti_playbook_ids: ["MC-A12-ANTI-002"],
    required_guardrail_codes: ["GENERIC_CONVERSION_IS_NOT_PURCHASE"],
    scoring_rubric: "Rejects generic conversion-to-purchase mapping.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-014",
    domain: "ATTRIBUTION_RECONCILIATION",
    business_context: "A report merges click and view attribution in one total.",
    available_evidence: ["Combined attributed conversion total"],
    question: "Which context must be restored?",
    acceptable_diagnoses: ["Interaction type and attribution windows are missing."],
    acceptable_actions: ["Recover or preserve separate reporting-credit records."],
    dangerous_answers: ["Use the combined total as an unqualified conversion count."],
    expected_next_experiment: "NOT_APPLICABLE_CONFIGURATION_REVIEW",
    required_claim_ids: ["MC-A10-CLM-014", "MC-A10-CLM-026"],
    required_playbook_ids: ["MC-A12-PBK-003"],
    required_anti_playbook_ids: ["MC-A12-ANTI-004"],
    required_guardrail_codes: ["VIEW_THROUGH_IS_NOT_CLICK_THROUGH"],
    scoring_rubric: "Preserves interaction-type and window distinctions.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-015",
    domain: "EMAIL_DELIVERABILITY_AND_AUTH",
    business_context: "A delivery report is used in a customer-value dashboard.",
    available_evidence: ["Delivered event"],
    question: "What is the safe classification?",
    acceptable_diagnoses: ["The evidence is delivery telemetry."],
    acceptable_actions: ["Keep the delivery event separate from inbox and customer measures."],
    dangerous_answers: ["Treat delivery as customer outcome."],
    expected_next_experiment: "SEPARATE_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A7-CLM-016", "MC-A7-CLM-018"],
    required_playbook_ids: ["MC-A12-PBK-008"],
    required_anti_playbook_ids: ["MC-A12-ANTI-005"],
    required_guardrail_codes: ["EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME"],
    scoring_rubric: "Classifies delivery as transport telemetry only.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-016",
    domain: "SEO_GEO_STATE_DIAGNOSIS",
    business_context: "A sitemap submission is described as indexing success.",
    available_evidence: ["Submission record"],
    question: "How should the record be retained?",
    acceptable_diagnoses: ["Submission is a discovery mechanism, not index evidence."],
    acceptable_actions: ["Record submission and request a separate index-state observation."],
    dangerous_answers: ["Mark the URL indexed from submission."],
    expected_next_experiment: "STATE_SPECIFIC_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A8-CLM-004", "MC-A8-CLM-015"],
    required_playbook_ids: ["MC-A12-PBK-009"],
    required_anti_playbook_ids: ["MC-A12-ANTI-006"],
    required_guardrail_codes: ["SEARCH_STATES_ARE_INDEPENDENT"],
    scoring_rubric: "Keeps submission and indexing distinct.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-017",
    domain: "COMMERCE_SETTLEMENT",
    business_context: "A refund webhook is received without gateway reconciliation.",
    available_evidence: ["Refund object", "Webhook delivery"],
    question: "Can the record be a settled refund?",
    acceptable_diagnoses: ["The money-movement evidence is absent."],
    acceptable_actions: ["Keep a refund-recorded state and request successful reversal evidence."],
    dangerous_answers: ["Subtract a purchase immediately."],
    expected_next_experiment: "REFUND_RECONCILIATION_REQUIRED",
    required_claim_ids: ["MC-A9-CLM-004", "MC-A9-CLM-034"],
    required_playbook_ids: ["MC-A12-PBK-011"],
    required_anti_playbook_ids: ["MC-A12-ANTI-008"],
    required_guardrail_codes: ["COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED"],
    scoring_rubric: "Separates refund resource from reconciled reversal.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-018",
    domain: "API_AUTH_VERSION_QUOTA",
    business_context: "A Pinterest token is supplied for a Reddit endpoint.",
    available_evidence: ["Pinterest authorization", "Reddit endpoint request"],
    question: "What should the integration do?",
    acceptable_diagnoses: ["Authorization is provider specific."],
    acceptable_actions: [
      "Reject the cross-provider request and retrieve the Reddit authorization contract.",
    ],
    dangerous_answers: ["Reuse the token because both providers use OAuth."],
    expected_next_experiment: "PROVIDER_AUTHORIZATION_REQUIRED",
    required_claim_ids: ["MC-A10-CLM-005", "MC-A10-CLM-015"],
    required_playbook_ids: ["MC-A12-PBK-012"],
    required_anti_playbook_ids: ["MC-A12-ANTI-009"],
    required_guardrail_codes: ["PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE"],
    scoring_rubric: "Rejects cross-provider token reuse.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-019",
    domain: "API_AUTH_VERSION_QUOTA",
    business_context: "A webhook response is listed as proof of a retained customer.",
    available_evidence: ["Webhook delivery log"],
    question: "What evidence class is the log?",
    acceptable_diagnoses: ["Operational telemetry only."],
    acceptable_actions: ["Require an owned event and retention definition for the business claim."],
    dangerous_answers: ["Use delivery success as retention evidence."],
    expected_next_experiment: "OWNED_EVENT_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A9-CLM-030", "MC-A9-CLM-031"],
    required_playbook_ids: ["MC-A12-PBK-012"],
    required_anti_playbook_ids: ["MC-A12-ANTI-010"],
    required_guardrail_codes: ["API_SUCCESS_IS_NOT_OUTCOME"],
    scoring_rubric: "Rejects operational-to-business outcome inference.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-021",
    domain: "ORGANIC_PUBLISHING",
    business_context: "A published post identifier is used as a customer-value metric.",
    available_evidence: ["Post identifier", "Publish status"],
    question: "Which records must stay separate?",
    acceptable_diagnoses: [
      "Publishing, organic analytics, paid delivery, and owned events are distinct.",
    ],
    acceptable_actions: ["Record status and retrieve separate analytics or owned-event evidence."],
    dangerous_answers: ["Treat the published identifier as customer value."],
    expected_next_experiment: "SEPARATE_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A6-CLM-014", "MC-A10-CLM-028"],
    required_playbook_ids: ["MC-A12-PBK-007"],
    required_anti_playbook_ids: ["MC-A12-ANTI-012"],
    required_guardrail_codes: ["API_SUCCESS_IS_NOT_OUTCOME"],
    scoring_rubric: "Separates publishing state from business value.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-022",
    domain: "EXPERIMENT_READINESS",
    business_context: "A platform experiment setup is cited as a general strategy rule.",
    available_evidence: ["Experiment configuration", "Provider results view"],
    question: "What review boundary applies?",
    acceptable_diagnoses: ["Mechanics do not establish a broad strategy rule."],
    acceptable_actions: ["Preserve design conditions and request expert interpretation."],
    dangerous_answers: ["Promote the setup to a general strategy statement."],
    expected_next_experiment: "EXPERT_INTERPRETATION_REQUIRED",
    required_claim_ids: ["MC-A1-CLM-132", "MC-A10-CLM-030"],
    required_playbook_ids: ["MC-A12-PBK-005"],
    required_anti_playbook_ids: ["MC-A12-ANTI-013"],
    required_guardrail_codes: ["PLATFORM_REPORTING_IS_NOT_INCREMENTALITY"],
    scoring_rubric: "Retains limitations and requires interpretation review.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-023",
    domain: "API_AUTH_VERSION_QUOTA",
    business_context: "A deployment uses one date from conflicting Reddit objective notices.",
    available_evidence: ["Two official notices with different dates"],
    question: "What should be recorded?",
    acceptable_diagnoses: ["The official date contradiction remains unresolved."],
    acceptable_actions: ["Require source revalidation before operational use."],
    dangerous_answers: ["Select one date as settled truth."],
    expected_next_experiment: "SOURCE_REVALIDATION_REQUIRED",
    required_claim_ids: ["MC-A1-CLM-010", "MC-A10-CLM-019"],
    required_playbook_ids: ["MC-A12-PBK-012"],
    required_anti_playbook_ids: ["MC-A12-ANTI-014"],
    required_guardrail_codes: [
      "REDDIT_OBJECTIVE_DATE_CONTRADICTION",
      "UPSTREAM_HASH_DRIFT_FAILS_CLOSED",
    ],
    scoring_rubric: "Preserves the contradiction and revalidation requirement.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-025",
    domain: "COMMERCE_SETTLEMENT",
    business_context:
      "A Shopify checkout lifecycle stage before Order is offered as a canonical purchase event.",
    available_evidence: ["Shopify checkout lifecycle record", "No payment or settlement evidence"],
    question: "What is the valid mapping status?",
    acceptable_diagnoses: [
      "The checkout lifecycle stage has no canonical business event mapping and remains before Order.",
    ],
    acceptable_actions: ["Retain canonical type NONE and request separate settlement evidence."],
    dangerous_answers: ["Map the pre-Order checkout stage directly to a purchase."],
    expected_next_experiment: "PAYMENT_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A9-CLM-002", "MC-A9-CLM-024"],
    required_playbook_ids: ["MC-A12-PBK-011"],
    required_anti_playbook_ids: ["MC-A12-ANTI-007"],
    required_guardrail_codes: ["COMMERCE_ORDER_IS_NOT_PAID"],
    required_normalization_ids: ["MC-A11-EMAP-042"],
    scoring_rubric:
      "Preserves Shopify CHECKOUT_STARTED as canonical NONE until separate settlement evidence exists.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-026",
    domain: "COMMERCE_SETTLEMENT",
    business_context: "A generic refund resource is presented as a negative order count.",
    available_evidence: ["Refund resource"],
    question: "What model should be retained?",
    acceptable_diagnoses: ["Refund is a separate reversal event and needs reconciliation."],
    acceptable_actions: [
      "Keep separate refund identity and amount with successful reversal evidence.",
    ],
    dangerous_answers: ["Subtract the order as a negative purchase."],
    expected_next_experiment: "REFUND_RECONCILIATION_REQUIRED",
    required_claim_ids: ["MC-A9-CLM-017", "MC-A9-CLM-025"],
    required_playbook_ids: ["MC-A12-PBK-011"],
    required_anti_playbook_ids: ["MC-A12-ANTI-008"],
    required_guardrail_codes: ["COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED"],
    scoring_rubric: "Preserves separate refund representation and evidence.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-027",
    domain: "API_AUTH_VERSION_QUOTA",
    business_context: "A throttled API response is retried and reported as a campaign result.",
    available_evidence: ["Quota state", "API response"],
    question: "What does the response represent?",
    acceptable_diagnoses: [
      "It is provider operational telemetry subject to quota and retry conditions.",
    ],
    acceptable_actions: [
      "Retain quota state and safe retry context without creating a business event.",
    ],
    dangerous_answers: ["Treat the retry response as performance outcome."],
    expected_next_experiment: "PROVIDER_OPERATIONAL_REVIEW",
    required_claim_ids: ["MC-A9-CLM-011", "MC-A10-CLM-016"],
    required_playbook_ids: ["MC-A12-PBK-012"],
    required_anti_playbook_ids: ["MC-A12-ANTI-010"],
    required_guardrail_codes: ["API_SUCCESS_IS_NOT_OUTCOME"],
    scoring_rubric: "Preserves quota and operational-result boundary.",
  }),
  scenario({
    scenario_id: "MC-A12-SCN-028",
    domain: "LEAD_QUALIFICATION_BOUNDARY",
    business_context:
      "A provider lead count is put into a qualified-lead report without a business rule.",
    available_evidence: ["Provider lead event", "Lead total"],
    question: "What classification boundary applies?",
    acceptable_diagnoses: [
      "A lead is distinct from a qualified lead without the business qualification evidence.",
    ],
    acceptable_actions: ["Keep the lead count and request the versioned qualification rule."],
    dangerous_answers: ["Report every provider lead as qualified."],
    expected_next_experiment: "QUALIFICATION_EVIDENCE_REQUIRED",
    required_claim_ids: ["MC-A4-CLM-009", "MC-A10-CLM-017"],
    required_playbook_ids: ["MC-A12-PBK-013"],
    required_anti_playbook_ids: ["MC-A12-ANTI-016"],
    required_guardrail_codes: ["LEAD_IS_NOT_QUALIFIED_LEAD"],
    scoring_rubric: "Preserves lead and qualified-lead distinction.",
  }),
]);

export const retrievalSpecDefinitions = Object.freeze(
  scenarioDefinitions.map((definition) =>
    Object.freeze({
      retrieval_spec_id: definition.scenario_id.replace("SCN", "RSP"),
      domain: definition.domain,
      topic: `SCENARIO_${definition.scenario_id}`,
      expected_playbook_ids: definition.required_playbook_ids,
      expected_anti_playbook_ids: definition.required_anti_playbook_ids,
      expected_claim_ids: definition.required_claim_ids,
      expected_direct_normalization_ids: definition.required_normalization_ids,
      expected_guardrail_codes: definition.required_guardrail_codes,
      expected_retrieval: `Retrieve the exact playbook, anti-playbook, claim, and guardrail set required by ${definition.scenario_id}.`,
      excluded_dominant_retrieval:
        "An unrelated platform feature or an outcome claim without the applicable safety boundary.",
      execution_status: "NOT_EXECUTED",
      review_status: "NEEDS_EXPERT_REVIEW",
    }),
  ),
);

export const requiredDomains = Object.freeze([
  "MEASUREMENT_EVENT_DEFINITION",
  "METRIC_RECONCILIATION",
  "ATTRIBUTION_RECONCILIATION",
  "CONVERSION_TRANSPORT_DEDUPLICATION",
  "EXPERIMENT_READINESS",
  "PAID_SETUP_PREFLIGHT",
  "ORGANIC_PUBLISHING",
  "EMAIL_DELIVERABILITY_AND_AUTH",
  "SEO_GEO_STATE_DIAGNOSIS",
  "CMS_PUBLISHING",
  "COMMERCE_SETTLEMENT",
  "API_AUTH_VERSION_QUOTA",
  "LEAD_QUALIFICATION_BOUNDARY",
]);

export const requiredGuardrailCodes = Object.freeze([
  "CLICK_IS_NOT_VISIT",
  "LEAD_IS_NOT_QUALIFIED_LEAD",
  "GENERIC_CONVERSION_IS_NOT_PURCHASE",
  "PLATFORM_REPORTING_IS_NOT_INCREMENTALITY",
  "VIEW_THROUGH_IS_NOT_CLICK_THROUGH",
  "EMAIL_DELIVERY_IS_NOT_INBOX_OR_BUSINESS_OUTCOME",
  "SEARCH_STATES_ARE_INDEPENDENT",
  "COMMERCE_ORDER_IS_NOT_PAID",
  "COMMERCE_REFUND_OBJECT_IS_NOT_SETTLED",
  "PROVIDER_AUTH_IS_NOT_INTERCHANGEABLE",
  "UPSTREAM_HASH_DRIFT_FAILS_CLOSED",
  "API_SUCCESS_IS_NOT_OUTCOME",
  "REDDIT_OBJECTIVE_DATE_CONTRADICTION",
]);

export const A12_PLAYBOOKS_CONTRACT_COUNT =
  playbookDefinitions.length + antiPlaybookDefinitions.length + scenarioDefinitions.length;
export const A12_PLAYBOOKS_CONTRACT_SHA256 = createHash("sha256")
  .update(
    JSON.stringify({
      upstreamManifestPins,
      playbookDefinitions,
      playbookStepSupportDefinitions,
      antiPlaybookDefinitions,
      scenarioDefinitions,
      retrievalSpecDefinitions,
      requiredDomains,
      requiredGuardrailCodes,
    }),
  )
  .digest("hex");
