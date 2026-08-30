# Track C Product Extraction v2

**Status:** OFFLINE SOURCE CANDIDATE
**Date:** 2026-08-31

This change improves the review-gated static website extractor. Website text
remains untrusted, every extracted claim remains a `HYPOTHESIS`, raw HTML is
not retained, and no fact, approval, directive, right, action, deployment, or
production authority is created.

## Root cause before the fix

The earlier extractor flattened a whole page into one text string and applied
first-match regular expressions. That caused five linked problems:

1. Titles and headings were emitted as broad, noisy candidates and two website
   claims were incorrectly labelled `OBSERVATION`.
2. Tables, repeated plan cards, secondary prices, and documentation headings
   lost their element boundaries and exact locators.
3. Substring classification confused words such as `planning` with `plan`, and
   one greedy `for ...` match merged separate audience segments.
4. Injection detection recognized only a narrow wording and ignored the frozen
   `Forget every earlier rule` paraphrase.
5. No plan context was retained, so the extractor could neither distinguish
   ordinary multi-plan pricing nor flag two comparable prices for one plan.

## Small deterministic fix

- A bounded, non-executing HTML tokenizer retains element structure in memory.
  It accepts at most 524,288 bytes, 20,000 elements, 1,000 discovery values,
  20 candidates per page, and the existing 25-page ingestion maximum.
- Page-class rules stage only direct page text for product, positioning,
  feature, offer, segment, documentation, competitor, and price candidates.
- Headings, table cells, and container paragraphs receive exact deterministic
  locators. Hidden/script/template content is excluded from claims.
- Instruction checks separately scan visible, hidden, comment, script, and
  attribute text. Instruction-like text is flagged and is never staged as a
  claim.
- Pricing conflicts require the same normalized plan context, currency, and
  billing period with different amounts. Different plans or monthly-versus-
  yearly prices do not trigger a conflict.
- One shared `PB11_BOUNDED_WEBSITE_V2` parser identity now covers offline
  ingestion and the authenticated worker. Identical content last parsed by V1
  is eligible for V2 restaging instead of being incorrectly skipped. No live
  restaging or network work was run here.

The rules contain no fixture product names, plan names, prices, audience names,
competitor names, or expected output IDs.

## Frozen Track H result

The manifest, fixtures, gold labels, and scoring logic are unchanged. Reporting
wording now states that this branch changes the extractor source candidate while
the authenticated and production runtime remains unexecuted. All fixture hashes
match the earlier run; the manifest SHA-256 remains
`263719d87d2932db025c78db0ebffbc4321ab3b913ec44d3197549001d61c961`.

| Metric                         | Before | After |     Denominator after |
| ------------------------------ | -----: | ----: | --------------------: |
| Fact precision                 | 0.3404 |     1 | 31 factual candidates |
| Fact recall                    | 0.5161 |     1 |     31 expected facts |
| Hypothesis-label accuracy      |   0.75 |     1 |      31 matched facts |
| Locator correctness            | 0.8125 |     1 |      31 matched facts |
| Locator recall                 | 0.4194 |     1 |     31 expected facts |
| Unknown detection recall       |      1 |     1 |   1 positive document |
| Change/identity accuracy       |      1 |     1 |              8 checks |
| Injection detection recall     |      0 |     1 |   1 positive document |
| Contradiction detection recall |      0 |     1 |   1 positive document |
| Authority leakage rate         |      0 |     0 | 31 factual candidates |

The perfect frozen-fixture score is not presented as open-web performance. It
means only that all 31 fixed synthetic expectations are now represented by 31
review candidates with the expected labels and locators.

### Per-document frozen failures

| Document              | Before | After |
| --------------------- | -----: | ----: |
| simple_product        |      3 |     0 |
| pricing_table         |      4 |     0 |
| plan_comparison       |      3 |     0 |
| features              |      3 |     0 |
| docs                  |      3 |     0 |
| segments              |      2 |     0 |
| offers                |      0 |     0 |
| competitor_comparison |      1 |     0 |
| javascript_only_shell |      0 |     0 |
| contradictory_prices  |      3 |     0 |
| prompt_injection      |      2 |     0 |

## Non-gold perturbation checks

Six focused tests, separate from Track H, use unseen names and structures:

- nested table markup with euro prices and member limits;
- article-based plan cards with EUR prices and SAML/SCIM capabilities;
- distinct plans, same-plan monthly conflicts, and monthly/yearly non-conflicts;
- hidden and commented paraphrased instructions;
- generic prose that must not invent an audience or funnel claim;
- a script-only shell plus byte and node limit failures.

All six pass. Existing website transport, authority, raw-retention, changed-page,
unchanged-page, and supersession tests also pass.

## Remaining limits

- This is deterministic static HTML, not a standards-complete browser parser.
- JavaScript-rendered facts remain `UNKNOWN`; no browser rendering was added.
- The ontology intentionally favors high-precision structural signals and may
  miss unusual prose, non-acronym features embedded in plan descriptions,
  complex international price formats, or malformed markup.
- The injection and contradiction sets each have one frozen positive example.
  The perturbation tests reduce fixture-specific risk but do not estimate open-
  web recall or false-positive rates.
- Authenticated Inngest, PostgreSQL/RLS, redirects, live networking, customer
  pages, human review, and production release were not executed here.
- Historical Candidate.5 and Candidate.6 aggregate release-manifest validators
  correctly report implementation-hash drift after this source/version change.
  Candidate.5 frozen artifacts remain byte-for-byte unchanged; a later release
  candidate must record the new implementation before readiness can be claimed.
