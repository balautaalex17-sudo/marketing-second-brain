# Phase 3 Rights Report

## Result

Rights completeness is 100% for 63 registered sources. Every source is `REFERENCE_ONLY` with `store_metadata=true` and `store_original_summary=true`. Every source has `store_short_excerpt`, `store_full_text`, `create_embeddings`, `fine_tune`, `redistribute`, and `commercial_internal_use` set to false.

This is conservative by design. A public page supports metadata and original notes, not a presumption of a redistributable corpus or a training set. Hosted migrations `20260821182816` and `20260821204125` are applied. Parent-run compact transaction-rolled-back safeguards passed 8/8 while the corpus remained empty, then the complete 10-assertion Phase 3 pgTAP assertion body ran through a temporary result-capture wrapper in one rollback-only transaction: 10 `ok`, 0 `not ok`, and no failures. Post-apply compact checks confirmed all eight permission columns are granted to `authenticated`, the trigger function is not client-callable, and corpus rows remain 0. Post-DDL advisors found 0 Phase-3-specific security/performance findings; 10 pre-existing security warnings remain. Local Docker parity is still pending.

The expiry trigger is a write-time guard: it rejects a new or updated elevated permission that is already expired. The runtime helper can deny expired use, but no future source-body, embedding, or reuse pipeline is wired to call it yet. Neither mechanism automatically clears a permission flag solely because a future expiry passes, so post-expiry cleanup/revalidation remains a required future operating control.
