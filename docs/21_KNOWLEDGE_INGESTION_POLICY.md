# Knowledge Ingestion Policy

## Purpose

This policy separates an ordinary citation from permission to copy or derive from a source. A public URL can support a reference without granting reuse rights.

## Permission fields

Each source stores these explicit permissions:

| Field | Meaning |
| --- | --- |
| `store_metadata` | Keep title, URL, publisher, date, locator, and rights record. |
| `store_original_summary` | Keep an original paraphrase written by the curator. |
| `store_short_excerpt` | Store a small quoted excerpt. |
| `store_full_text` | Store the source body, transcript, chapter, or equivalent. |
| `create_embeddings` | Generate vectors from source material. |
| `fine_tune` | Use source material for model training or fine-tuning. |
| `redistribute` | Share the retained source material outside the authorized boundary. |
| `commercial_internal_use` | Reuse source material commercially inside the organization. |

`rights_expires_at` is a stop signal, not a reminder to keep processing. The runtime helper can deny an expired permission, but it is not yet wired into future reuse pipelines. The database trigger also rejects a new or updated elevated permission when its expiry is already in the past.

## Default rule

The Phase 3 bundle uses `REFERENCE_ONLY` for all 63 sources. It permits metadata and original paraphrased notes only. Excerpts, full text, embeddings, fine-tuning, redistribution, and commercial reuse are false.

The database rejects full-text storage, embeddings, fine-tuning, redistribution, and commercial source reuse for `UNKNOWN`, `REFERENCE_ONLY`, and `RESTRICTED` sources. It does not automatically erase permission flags merely because a future expiry later passes. A future reuse pipeline must call the runtime helper, and an operating procedure must clean up or revalidate expired elevated permissions. A claim can still cite a source and store an original atomic note because that is different from retaining the source body.

## Intake procedure

1. Register the canonical URL, access date, source version, discovery query, and exact locator.
2. Record the narrowest truthful rights status and every permission flag.
3. Store only material the recorded permissions allow.
4. Create original notes and atomic claims with a source/version locator.
5. Run a challenge pass and route high-impact claims to qualified review.
6. Freeze and hash the reviewed bundle before an authorized import.

Never bypass a paywall, copy a transcript into a note, infer a license from public access, or relabel copyrighted public material as `PUBLIC_DOMAIN`.
