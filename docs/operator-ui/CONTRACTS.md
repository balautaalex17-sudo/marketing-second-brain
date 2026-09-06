# Capability and presentation contracts

No pre-UI operator framework exists at baseline. Reuse Product confirmation experience and Measurement workspace types. `lib/operator/contracts.ts` adds presentation-only Overview and EvidenceReference types. Services remain the sole authority. All private reads require session + business membership; no private payload in URLs or global cache.

| Surface / action | Existing capability | Integration boundary |
| --- | --- | --- |
| Overview | scoped `businesses`, `loadProductConfirmationExperience`, `loadMeasurementWorkspace` | INTEGRATED; unavailable reads explicitly shown; no invented aggregates |
| Business review | `reviewProductCandidate`, separate `confirmProductFactFromEvidence` | INTEGRATED; candidate disposition never silently confirms a fact |
| Data import/review | `createAndValidateMeasurementImport`, `commitMeasurementImport`, `createMeasurementQualityAssessment`, `approveMeasurementDefinition` | INTEGRATED manual import; live providers require external authorization/composition |
| Diagnosis | `buildDecisionEvidenceBundle`, `diagnoseGrowthFromDecisionEvidence` | READ_ONLY; missing/conflicting evidence yields blocked assessment |
| Proposal comparison | v2 Planner; no production `proposeCandidates` | SIMULATION_ONLY comparison; real generation BLOCKED_BY_BACKEND |
| Ledger | atomic draft adapter, authenticated persisted Ledger reads | READ_ONLY history; real draft construction blocked until proposal composition exists |
| Review inbox | Product review queue + draft Measurement definitions | INTEGRATED within available contracts; no spending approval |
| Membership/privacy | existing governed membership, export and erasure services | INTEGRATED; destructive confirmation preserved |
| Activity | scoped import/ingestion, memory and Ledger records | READ_ONLY; production observability event stream unavailable |
| Paid review | disabled paid-canary contracts | SIMULATION_ONLY; no provider identity/approval/runtime supplied |

UI statuses: INTEGRATED, READ_ONLY, SIMULATION_ONLY, BLOCKED_BY_BACKEND, NOT_IMPLEMENTED. These describe implementation, not authorization.

Synthetic demo `/demo/fieldwork` is independent of Supabase. Fixture mutations persist in a demo-specific browser store only. Local database fixture is a distinct synthetic tenant in loopback Docker Supabase, never a hosted database. Tests must label mock vs local database evidence. No live provider writes or spending approvals.
