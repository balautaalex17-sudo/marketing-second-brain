"use client";
import Link from "next/link";
import type { Opportunity, ResearchRun } from "@/lib/research-engine/contracts";
import { candidateHref, economicLabel } from "@/lib/research-engine/presentation";
import { decisionSummary } from "@/lib/research-engine/evaluation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EvidenceState } from "./briefing";
import { rememberResearchPosition } from "./url-state";

export function OpportunityComparison({
  run,
  candidates,
  base,
  open,
  close,
  returnTo,
}: {
  run: ResearchRun;
  candidates: Opportunity[];
  base: string;
  open: boolean;
  close: () => void;
  returnTo: string;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <DialogContent className="research-design-scope rd-comparison-dialog">
        <DialogHeader>
          <DialogTitle>Compare opportunities</DialogTitle>
          <DialogDescription>
            Commercial appeal, evidence and the priority of testing are separate judgments.
          </DialogDescription>
        </DialogHeader>
        {candidates.length < 2 ? (
          <p className="rd-empty">
            Select two or three opportunities from this mission to compare.
          </p>
        ) : (
          <>
            <Table aria-label="Opportunity comparison">
              <TableHeader>
                <TableRow>
                  <TableHead>Decision dimension</TableHead>
                  {candidates.map((c) => (
                    <TableHead key={c.id}>
                      {c.title}
                      <p className="rd-meta">Version {c.version}</p>
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableHead scope="row">Commercial mechanism</TableHead>
                  {candidates.map((c) => (
                    <TableCell key={c.id}>
                      {c.profitMechanism}
                      <p className="rd-meta">{c.advantage}</p>
                    </TableCell>
                  ))}
                </TableRow>
                <TableRow>
                  <TableHead scope="row">Evidence strength</TableHead>
                  {candidates.map((c) => (
                    <TableCell key={c.id}>
                      <EvidenceState run={run} candidate={c} />
                      <p>
                        {run.verification?.findings.find((f) => f.candidateId === c.id)
                          ?.rationale || "Verification is not recorded."}
                      </p>
                      <p className="rd-meta">
                        {c.evidenceIds.length} linked supporting records;{" "}
                        {c.opposingEvidenceIds.length} opposing records. Record counts are not
                        independent confirmations.
                      </p>
                    </TableCell>
                  ))}
                </TableRow>
                <TableRow>
                  <TableHead scope="row">Net profit scenario</TableHead>
                  {candidates.map((c) => (
                    <TableCell key={c.id}>
                      {economicLabel(c).value}
                      <p className="rd-meta">{economicLabel(c).note}</p>
                    </TableCell>
                  ))}
                </TableRow>
                <TableRow>
                  <TableHead scope="row">Priority of testing</TableHead>
                  {candidates.map((c) => (
                    <TableCell key={c.id}>
                      {c.test.description}
                      <p className="rd-meta">
                        {c.test.cost} · {c.test.duration}
                      </p>
                    </TableCell>
                  ))}
                </TableRow>
                <TableRow>
                  <TableHead scope="row">What could change the decision</TableHead>
                  {candidates.map((c) => (
                    <TableCell key={c.id}>
                      {c.test.disconfirmingObservation}
                      <p className="rd-meta">{c.failureConditions.join(" ")}</p>
                      <Link
                        href={candidateHref(base, run, c, "thesis", returnTo)}
                        onClick={(e) => rememberResearchPosition(e.currentTarget)}
                      >
                        Inspect full analysis
                      </Link>
                    </TableCell>
                  ))}
                </TableRow>
              </TableBody>
            </Table>
            <p className="rd-meta">
              Do not add individual upside estimates.{" "}
              {decisionSummary(run)
                .conflicts.map((c) => c.reason)
                .join(" ") ||
                "Portfolio dependencies and duplicated upside have not been established."}
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
