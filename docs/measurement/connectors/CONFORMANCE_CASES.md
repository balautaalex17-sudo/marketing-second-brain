# Connector Conformance Cases

All connectors run the same ordered catalog. Optional cases return `UNSUPPORTED_CAPABILITY` only
when the corresponding capability is not declared.

| Case                        | Required capability | Passing behavior                                                                   |
| --------------------------- | ------------------- | ---------------------------------------------------------------------------------- |
| pagination                  | `PAGINATION`        | Multiple pages produce distinct, complete M0-valid staging rows.                   |
| cursor persistence          | Core                | A JSON checkpoint resumes at the next cursor and contains no credential reference. |
| exact replay                | Core                | Re-reading the same source creates byte-equivalent canonical JSON staging output.  |
| webhook duplicate           | `WEBHOOKS`          | Identical delivery becomes one unique row and one duplicate.                       |
| out-of-order delivery       | Core                | No row is dropped and backward event time is explicit.                             |
| late event                  | Core                | Late evidence remains append-only and explicitly marked.                           |
| correction                  | `CORRECTIONS`       | A correction links to an existing target and never overwrites it.                  |
| refund                      | `REFUNDS`           | A refund is a positive linked financial row, not negative revenue or deletion.     |
| deletion/tombstone          | `TOMBSTONES`        | Tombstone remains staging evidence and cannot enter M0/M1 canonical input.         |
| API timeout                 | Core                | Timeout is typed, retryable, and does not advance a checkpoint.                    |
| partial page                | Core                | Partial data is visible but cannot advance a checkpoint.                           |
| rate limiting               | Core                | Limit state is typed and no immediate network retry occurs.                        |
| retry-after                 | Core                | Retry delay survives in error and rate-limit reports.                              |
| expired authentication      | Core                | Expiry is reported through an opaque reference and blocks fetch.                   |
| permission loss             | Core                | Missing read scope is explicit and blocks fetch.                                   |
| schema drift                | Core                | Expected and observed schema versions remain separate with bounded issues.         |
| unknown enum                | Core                | The row is isolated and rejected without guessing semantics.                       |
| currency mismatch           | `MULTI_CURRENCY`    | Source currency is preserved and quality review is required without invented FX.   |
| time-zone conversion        | `LOCAL_TIME_ZONES`  | Local timestamp becomes UTC while original offset evidence is preserved.           |
| provider ID collision       | Core                | IDs collide only inside their provider scope, not across source identities.        |
| source watermark            | `SOURCE_WATERMARKS` | Occurrence and receipt horizons are separately reported.                           |
| reconciliation disagreement | `RECONCILIATION`    | Provider and staging count disagreement remains visible and unresolved.            |
| tenant/business scope       | Core                | Trusted context replaces provider-supplied scope.                                  |
| secret redaction            | Core                | Sentinel secrets are absent from staging and captured logs.                        |

The runner blocks common Node network entry points while each case executes. Synthetic timeout,
rate-limit, authentication, and permission failures are local state transitions, not HTTP calls.

## Adversarial security and operations cases

These focused tests run in addition to, and do not change, the 72 provider/case baseline:

| Boundary             | Adversarial behavior                                                                                   |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| credential grammar   | wrong namespace, extra path, query, fragment, whitespace, secret label, and secret prefix are rejected |
| credential shape     | extra fields carrying inline material are rejected even when the reference itself is valid             |
| staging redaction    | bearer material and credential references under harmless keys are rejected                             |
| diagnostic redaction | references, sentinels, bearer values, JWT-shaped values, and connector log attempts are not retained   |
| scope authority      | excess and explicitly forbidden provider scopes block fetch                                            |
| credential lifecycle | wall-clock expiry and explicit revocation independently block fetch                                    |
| schema drift         | observation may continue, but checkpoint and governed import remain blocked                            |
| reconciliation       | unresolved count disagreement blocks governed import without inventing a resolution                    |
| report consistency   | `HEALTHY` or `MATCH` claims that contradict their evidence fail closed                                 |
