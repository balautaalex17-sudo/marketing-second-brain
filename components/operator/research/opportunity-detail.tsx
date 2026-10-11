"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Opportunity, ResearchRun } from "@/lib/research-engine/contracts";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import { netProfit } from "@/lib/research-engine/evaluation";
import { humanLabel, researchDate, researchReturnHref } from "@/lib/research-engine/presentation";

export function EvidenceRecord({
  run,
  id,
  opposes = false,
}: {
  run: ResearchRun;
  id: string;
  opposes?: boolean;
}) {
  const source = run.context.evidence.find((e) => e.id === id);
  if (!source)
    return <p className="rd-empty">Source {id} is unavailable in this evidence packet.</p>;
  return (
    <article className="rd-evidence-record" id={`source-${run.id}-${id}`}>
      <header>
        <strong>{source.locator || source.sourceId}</strong>
        <span className="rd-status">{opposes ? "Opposing evidence" : humanLabel(source.kind)}</span>
      </header>
      <p>{source.content}</p>
      <p className="rd-meta">
        Source {researchDate(source.sourceDate)} · retrieved {researchDate(source.retrievedAt)} ·
        version {source.sourceVersion}
      </p>
      {source.limitations.length > 0 && (
        <p className="rd-meta">
          <strong>Limitations: </strong>
          {source.limitations.join(" ")}
        </p>
      )}
    </article>
  );
}

export function RunDetails({ run, sample }: { run: ResearchRun; sample: boolean }) {
  return (
    <div className="rd-run-details">
      <p>
        {sample
          ? "Illustrative run. No model calls, provider receipts or actual costs."
          : `${run.tasks.filter((t) => t.receipt).length} recorded model calls · ${humanLabel(run.phase)} · ${humanLabel(run.status)}`}
      </p>
      <p>{run.stopReason || "The investigation is in progress."}</p>
      {run.tasks.length === 0 && <p className="rd-empty">No task receipts are recorded.</p>}
      {run.tasks.map((task) => (
        <details className="rd-disclosure" key={task.id}>
          <summary>
            {task.question}
            <span className="rd-meta">{humanLabel(task.status)}</span>
          </summary>
          <p>
            <strong>Completion criteria: </strong>
            {task.completionCriteria}
          </p>
          <p className="rd-meta">
            {task.capability}
            {task.receipt
              ? ` · ${task.receipt.provider} / ${task.receipt.model} · ${task.receipt.inputTokens + task.receipt.outputTokens} tokens`
              : " · No provider receipt"}
          </p>
          {task.error && <p className="rd-error">{task.error}</p>}
          <details>
            <summary>Recorded assignment and output</summary>
            <pre>
              {JSON.stringify(
                {
                  route: task.route,
                  receipt: task.receipt,
                  unreconciledReceipt: task.unreconciledReceipt,
                  output: task.output,
                },
                null,
                2,
              )}
            </pre>
          </details>
        </details>
      ))}
    </div>
  );
}

const detailTabs = ["thesis", "evidence", "opposition", "economics", "investigations", "runs"];
export function OpportunityDetail({
  run,
  candidate,
  base,
  sample,
  pending,
  readOnly,
  available,
  records,
  tab,
  onTab,
  returnTo,
  send,
}: {
  run: ResearchRun;
  candidate: Opportunity;
  base: string;
  sample: boolean;
  pending: boolean;
  readOnly: boolean;
  available: boolean;
  records: ExecutionRecord[];
  tab: string;
  onTab: (tab: string) => void;
  returnTo?: string | null;
  send: (body: Record<string, unknown>) => Promise<void>;
}) {
  const current = run.candidates.some(
    (c) => c.id === candidate.id && c.version === candidate.version,
  );
  const verification = current
    ? run.verification?.findings.find((f) => f.candidateId === candidate.id)
    : undefined;
  const rank = run.ranking.find(
    (r) => r.candidateId === candidate.id && r.version === candidate.version,
  );
  const saved = records.find(
    (r) =>
      r.versions[0].plan.decisionId ===
      `research-engine:${run.id}:${candidate.id}:v${candidate.version}`,
  );
  const handoff =
    run.handoffs.find((h) => h.candidateId === candidate.id && h.version === candidate.version) ??
    (saved ? { recordId: saved.id } : undefined);
  const work = records.find((r) => r.id === handoff?.recordId);
  const related = run.investigations.filter((i) =>
    i.claims.some((claim) =>
      [...claim.evidenceIds, ...claim.opposingEvidenceIds].some((id) =>
        [...candidate.evidenceIds, ...candidate.opposingEvidenceIds].includes(id),
      ),
    ),
  );
  const activeTab = detailTabs.includes(tab) ? tab : "thesis";
  return (
    <article className="rd-opportunity-detail">
      <Link className="rd-back" href={researchReturnHref(base, run.id, returnTo)} scroll={false}>
        Back to opportunities
      </Link>
      <header className="rd-detail-heading">
        <div>
          <h2>{candidate.title}</h2>
          <p>{candidate.customer}</p>
        </div>
        <span className="rd-status">Commercial hypothesis · version {candidate.version}</span>
      </header>
      {!current && (
        <p className="rd-notice">
          Historical candidate version. Start a new review from the current opportunity before
          creating a proposal.
        </p>
      )}
      <Tabs value={activeTab} onValueChange={onTab} className="rd-detail-tabs">
        <TabsList variant="line" aria-label="Opportunity analysis">
          {detailTabs.map((id) => (
            <TabsTrigger key={id} value={id}>
              {id.charAt(0).toUpperCase() + id.slice(1)}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="thesis">
          <dl className="rd-thesis">
            {[
              [
                "Customer and buying situation",
                `${candidate.customer}. ${candidate.buyingSituation}`,
              ],
              ["Problem", candidate.problem],
              ["Proposed intervention", candidate.intervention],
              ["Why this business could win", candidate.advantage],
              ["Profit mechanism", candidate.profitMechanism],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <h3>Critical assumptions</h3>
          <Lines values={candidate.assumptions} />
          <h3>Implementation requirements</h3>
          <Lines values={candidate.requirements} />
          <h3>Cheapest informative test</h3>
          <p>{candidate.test.description}</p>
          <dl className="rd-thesis">
            {[
              ["Measure", candidate.test.metric],
              ["Baseline", candidate.test.baseline],
              ["Expected observation", candidate.test.expectedObservation],
              ["Disconfirming observation", candidate.test.disconfirmingObservation],
              ["Design", candidate.test.design],
              ["Cost and duration", `${candidate.test.cost} · ${candidate.test.duration}`],
              ["Stop when", candidate.test.stoppingRule],
            ].map(([name, value]) => (
              <div key={name}>
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </TabsContent>
        <TabsContent value="evidence">
          <h3>Supporting evidence</h3>
          <p className="rd-meta">
            Sources describe observations in their stated context. They do not establish that the
            intervention will be profitable.
          </p>
          {verification && (
            <p>
              <span className="rd-status">{humanLabel(verification.status)}</span>{" "}
              {verification.rationale}
            </p>
          )}
          {candidate.evidenceIds.length ? (
            candidate.evidenceIds.map((id) => <EvidenceRecord key={id} run={run} id={id} />)
          ) : (
            <p className="rd-empty">No supporting source records are linked.</p>
          )}
        </TabsContent>
        <TabsContent value="opposition">
          <h3>Contrary evidence and objections</h3>
          {candidate.opposingEvidenceIds.length ? (
            candidate.opposingEvidenceIds.map((id) => (
              <EvidenceRecord key={id} run={run} id={id} opposes />
            ))
          ) : (
            <p className="rd-empty">
              No opposing source records are linked. This does not establish absence of contrary
              evidence.
            </p>
          )}
          <Lines
            values={[
              ...new Set([...(verification?.objections ?? []), ...(rank?.objections ?? [])]),
            ]}
          />
          <h3>Failure conditions</h3>
          <Lines values={candidate.failureConditions} />
          <h3>Missing decision evidence</h3>
          <Lines values={verification?.missingEvidence ?? []} />
        </TabsContent>
        <TabsContent value="economics">
          <h3>Net incremental profit</h3>
          <p>
            Scenarios compare this intervention with the current plan, with relevant costs counted
            once. These are estimates, not observed results.
          </p>
          {candidate.unquantifiedReason && (
            <p className="rd-notice">{candidate.unquantifiedReason}</p>
          )}
          {candidate.scenarios.length ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Scenario</TableHead>
                  <TableHead>Horizon</TableHead>
                  <TableHead>Net change</TableHead>
                  <TableHead>Limitations</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {candidate.scenarios.map((s) => (
                  <TableRow key={s.name}>
                    <TableCell>{humanLabel(s.name)}</TableCell>
                    <TableCell>{s.horizon}</TableCell>
                    <TableCell>
                      {new Intl.NumberFormat("en", {
                        style: "currency",
                        currency: s.currency,
                      }).format(netProfit(s))}
                    </TableCell>
                    <TableCell>{s.limitations}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="rd-empty">
              Profit upside is unquantified until its economic inputs are established.
            </p>
          )}
          {candidate.scenarios.map((s) => (
            <details className="rd-disclosure" key={s.name}>
              <summary>{humanLabel(s.name)} assumptions and costs</summary>
              <Lines values={s.assumptions} />
              <ul>
                {s.costs.map((cost) => (
                  <li key={cost.id}>
                    {cost.description}: {cost.amount} {s.currency} · {humanLabel(cost.category)}
                  </li>
                ))}
              </ul>
            </details>
          ))}
          {rank && (
            <>
              <h3>Ranking stability</h3>
              <p>
                {sample ? "Illustrative evaluation" : `${rank.familyCount} model families`} · median
                rank {rank.medianRank ?? "insufficient evidence"} · observed ranks{" "}
                {rank.minRank ?? "unavailable"} to {rank.maxRank ?? "unavailable"}.
              </p>
              <p>
                {rank.topShare === null
                  ? "No usable comparisons."
                  : `Ranked first in ${(rank.topShare * 100).toFixed(0)}% of comparisons, weighted equally per model family.`}{" "}
                Selection frequency is not a probability of profit.
              </p>
            </>
          )}
        </TabsContent>
        <TabsContent value="investigations">
          <h3>Related investigations</h3>
          {related.length ? (
            related.map((i) => (
              <article className="rd-evidence-record" key={i.taskId}>
                <strong>
                  {run.tasks.find((t) => t.id === i.taskId)?.question || "Recorded investigation"}
                </strong>
                <p>{i.summary}</p>
                <Lines values={i.gaps} />
              </article>
            ))
          ) : (
            <p className="rd-empty">
              No investigation is explicitly linked through this opportunity&apos;s evidence.
            </p>
          )}
        </TabsContent>
        <TabsContent value="runs">
          <h3>Research run</h3>
          <p className="rd-meta">
            Started {researchDate(run.createdAt)} · candidate version {candidate.version}
          </p>
          <RunDetails run={run} sample={sample} />
        </TabsContent>
      </Tabs>
      <footer className="rd-detail-actions">
        {handoff ? (
          <div>
            <Button asChild variant="outline">
              <Link href={`${base}/delivery?tab=experiments&selected=${handoff.recordId}`}>
                Open experiment proposal
              </Link>
            </Button>
            {work && (
              <p className="rd-meta">
                {humanLabel(work.state)} · {work.results.length} recorded outcomes ·{" "}
                {
                  work.learnings.filter((l) => l.promotionState === "reviewed_local_candidate")
                    .length
                }{" "}
                reviewed local learnings
              </p>
            )}
          </div>
        ) : (
          <Button
            disabled={pending || readOnly || run.phase !== "complete" || !current}
            onClick={() =>
              void send({
                action: "proposal",
                runId: run.id,
                candidateId: candidate.id,
                version: candidate.version,
              })
            }
          >
            {pending ? "Saving proposal…" : "Create experiment proposal"}
          </Button>
        )}
        <>
          <Button
            variant="outline"
            disabled={
              sample || readOnly || pending || !available || run.status === "active" || !current
            }
            onClick={() =>
              void send({ action: "challenge", runId: run.id, candidateId: candidate.id })
            }
          >
            Challenge assumption
          </Button>
          <Button
            variant="outline"
            disabled={
              sample || readOnly || pending || !available || run.status === "active" || !current
            }
            onClick={() =>
              void send({ action: "investigate", runId: run.id, candidateId: candidate.id })
            }
          >
            Investigate further
          </Button>
        </>
        {sample && (
          <p className="rd-meta">
            Connect a business and approve its research allowance to challenge or investigate this
            hypothesis.
          </p>
        )}
        <p className="rd-meta">
          Proposal requires review in Experiments. Approval and launch remain separate.
        </p>
      </footer>
    </article>
  );
}

function Lines({ values }: { values: string[] }) {
  return values.length ? (
    <ul>
      {values.map((value) => (
        <li key={value}>{value}</li>
      ))}
    </ul>
  ) : (
    <p className="rd-empty">Not recorded.</p>
  );
}
