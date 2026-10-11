"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ChevronDown,
  Search,
  Files,
  History,
  SlidersHorizontal,
  Workflow,
  ArrowRight,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import type { EngineView, ResearchRun } from "@/lib/research-engine/contracts";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import {
  criticalUnknowns,
  humanLabel,
  researchDate,
  usd,
} from "@/lib/research-engine/presentation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ResearchBriefing, ResearchFindings, OpportunityTable, type Inspection } from "./briefing";
import { OpportunityDetail, RunDetails } from "./opportunity-detail";
import { ResearchOrchestration, RunPreflight } from "./intelligence-panels";
import { evidenceLibraryScope, relatedCandidates } from "@/lib/research-engine/intelligence-view";
import { ResearchConfiguration } from "./configuration";
import { useResearchUrl } from "./url-state";
import { MarketWorkspace } from "./market-workspace";
import { MarketDisclosureSummary, MarketDisclosureBody } from "./market-disclosure";

const ResearchInspection = dynamic(
  () => import("./evidence-drawer").then((module) => module.ResearchInspection),
  {
    loading: () => (
      <p role="status" className="ri-empty-inline">
        Opening saved evidence…
      </p>
    ),
  },
);
const ResearchCommandMenu = dynamic(() => import("./command-menu"), { ssr: false });

export function ResearchEngineOverview({
  initial,
  businessId,
  businessName,
  actorId,
  sample,
  records,
  tab,
  initialRunId,
  detailCandidateId,
  navigation,
  onSampleProposal,
  embedded = false,
}: {
  initial: EngineView;
  businessId: string;
  businessName: string;
  actorId: string;
  sample: boolean;
  records: ExecutionRecord[];
  tab: string;
  initialRunId?: string | null;
  detailCandidateId?: string;
  navigation: ReactNode;
  onSampleProposal?: (run: ResearchRun, candidateId: string, version: number) => string;
  embedded?: boolean;
}) {
  const [view, setView] = useState(initial);
  const [selected, setSelected] = useState(initialRunId ?? initial.runs[0]?.id ?? "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [settings, setSettings] = useState(false);
  const [preflight, setPreflight] = useState(false);
  const [command, setCommand] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const commandTrigger = useRef<HTMLElement | null>(null);
  const params = useSearchParams();
  const { update: updateUrl } = useResearchUrl();
  const inspectionKind = params.get("inspectKind");
  const inspection: Inspection | null =
    params.get("inspect") &&
    (inspectionKind === "candidate" ||
      inspectionKind === "evidence" ||
      inspectionKind === "library" ||
      inspectionKind === "unknown")
      ? { kind: inspectionKind, id: params.get("inspect")! }
      : null;
  const inspectionKey = inspection ? `${inspection.kind}:${inspection.id}` : "";
  const router = useRouter();
  const engineElement = useRef<HTMLElement | null>(null);
  const run = view.runs.find((r) => r.id === selected);
  const marketMode = tab === "market" || tab === "customers" ? tab : null;
  const portalTheme = " rd-market-theme";
  const runId = run?.id;
  const runStatus = run?.status;
  const endpoint = `/api/businesses/${businessId}/research`;
  const base = sample ? "/preview" : `/app/businesses/${businessId}`;
  const policy = view.policy ?? run?.policy;
  const version = params.get("version");
  const detailCandidate =
    run && detailCandidateId
      ? [...run.candidates, ...run.candidateHistory].find(
          (c) => c.id === detailCandidateId && (!version || c.version === Number(version)),
        )
      : undefined;
  const sourceDates = run?.context.evidence.map((e) => e.retrievedAt).sort() ?? [];
  const inspectedCandidate =
    inspection?.kind === "candidate"
      ? run?.candidates.find((c) => c.id === inspection.id)
      : undefined;

  useEffect(() => {
    const open = () => {
      commandTrigger.current = document.activeElement as HTMLElement;
      setCommand(true);
    };
    const key = (event: KeyboardEvent) => {
      if (!embedded && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        event.stopPropagation();
        open();
      }
    };
    window.addEventListener("research-command", open);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("research-command", open);
      window.removeEventListener("keydown", key, true);
    };
  }, [embedded]);
  useEffect(() => {
    if (detailCandidateId) return;
    let position: string | null = null;
    try {
      position = sessionStorage.getItem(`research-position:${location.pathname}${location.search}`);
    } catch {
      /* Optional browser storage. */
    }
    if (position)
      requestAnimationFrame(() => {
        const scroll = engineElement.current?.closest(".in-content");
        if (scroll) scroll.scrollTop = Number(position);
      });
  }, [detailCandidateId]);
  useEffect(() => {
    if (sample || !runId || runStatus !== "active") return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const response = await fetch(`${endpoint}?runId=${runId}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Research progress could not refresh.");
        if (!controller.signal.aborted) {
          setView((old) => ({
            ...old,
            runs: old.runs.map((r) => (r.id === data.run.id ? data.run : r)),
          }));
          setError("");
        }
      } catch {
        if (!controller.signal.aborted)
          setError(
            "Progress could not refresh. The saved investigation can continue; reload to reconnect.",
          );
      }
      if (!controller.signal.aborted) timer = setTimeout(poll, 5000);
    };
    timer = setTimeout(poll, 3000);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [sample, runId, runStatus, endpoint]);

  const updateRun = (next: ResearchRun) => {
    setView((old) => ({ ...old, runs: [next, ...old.runs.filter((r) => r.id !== next.id)] }));
    setSelected(next.id);
  };
  async function send(body: Record<string, unknown>) {
    setPending(true);
    setError("");
    setNotice("");
    try {
      if (sample) {
        if (body.action !== "proposal" || !run || !onSampleProposal)
          throw new Error("Connect a business to run a real investigation.");
        const id = onSampleProposal(run, String(body.candidateId), Number(body.version));
        updateRun({
          ...run,
          handoffs: [
            ...run.handoffs.filter((h) => h.candidateId !== body.candidateId),
            { candidateId: String(body.candidateId), version: Number(body.version), recordId: id },
          ],
        });
        setNotice(
          "Sample experiment proposal saved in this browser. Review the design in Experiments.",
        );
        return;
      }
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The research action could not be saved.");
      if (data.run) updateRun(data.run);
      if (data.run && ["start", "challenge", "investigate"].includes(String(body.action))) {
        router.push(`${base}/research?run=${encodeURIComponent(data.run.id)}&area=research`);
      }
      if (data.view) setView(data.view);
      if (body.action === "configure") {
        setSettings(false);
        setNotice(
          "Research settings saved. Automatic research follows the saved goal and allowance.",
        );
      }
      if (body.action === "proposal")
        setNotice("Experiment proposal saved. Review its design and evidence in Experiments.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Research could not complete.");
    } finally {
      setPending(false);
    }
  }
  const inspect = (value: Inspection) => {
    if (!inspection && (command || !trigger.current?.isConnected))
      trigger.current = command ? commandTrigger.current : (document.activeElement as HTMLElement);
    const candidate =
      run &&
      (value.kind === "candidate"
        ? run.candidates.find((item) => item.id === value.id)
        : value.kind === "library"
          ? evidenceLibraryScope(run, value.id).candidate
          : value.kind === "unknown"
            ? criticalUnknowns(run).find((item) => item.question === value.id)?.candidate
            : (relatedCandidates(run, value.id).find((item) => item.id === params.get("focus")) ??
              relatedCandidates(run, value.id)[0]));
    updateUrl(
      { inspect: value.id, inspectKind: value.kind, ...(candidate ? { focus: candidate.id } : {}) },
      true,
    );
  };
  const closeInspector = () => {
    updateUrl({ inspect: null, inspectKind: null });
  };
  const inspectionTitle =
    inspectedCandidate?.title ||
    (inspection?.kind === "library"
      ? "Evidence intelligence"
      : inspection?.kind === "unknown"
        ? "Critical unknown"
        : "Source inspection");
  const inspectionBody =
    run && inspection ? (
      <ResearchInspection
        key={inspectionKey}
        run={run}
        inspection={inspection}
        base={base}
        sample={sample}
        inspect={inspect}
      />
    ) : null;
  const missionContext = (
    <dl className="rd-mission-meta">
      <div>
        <dt>Business</dt>
        <dd>{businessName}</dd>
      </div>
      <div>
        <dt>Scope</dt>
        <dd>
          {run?.brief?.tasks.length
            ? `${run.brief.tasks.length} scoped investigations`
            : "Business context and permitted sources"}
        </dd>
      </div>
      <div>
        <dt>Horizon</dt>
        <dd>{policy?.horizon || "Not set"}</dd>
      </div>
      <div>
        <dt>Allowance</dt>
        <dd>
          {sample
            ? "Illustrative · no spend"
            : policy
              ? `${usd(run?.spentMicrousd ?? 0)} / ${usd(policy.maxRunMicrousd)} per mission`
              : "Not set"}
        </dd>
      </div>
      <div>
        <dt>Source freshness</dt>
        <dd>
          {sourceDates.length
            ? `Retrieved ${researchDate(sourceDates.at(-1)!)}`
            : "No sources retrieved"}
          <span className="rd-meta">
            {run?.context.evidence.some((e) => e.validUntil && e.validUntil <= run.createdAt)
              ? "Sources expired before this mission"
              : "Validity needs source review"}
          </span>
        </dd>
      </div>
    </dl>
  );
  const MissionFrame = marketMode ? "details" : "div";
  const missionPanel = (
    <MissionFrame
      className={marketMode ? "mw-mission-setup mw-disclosure" : undefined}
      style={marketMode ? undefined : { display: "contents" }}
    >
      {marketMode && (
        <MarketDisclosureSummary
          icon={SlidersHorizontal}
          title="Research mission & setup"
          description="Objective, source permissions and research limits."
        />
      )}
      <Card className={`rd-mission-card${marketMode ? " mw-mission-card" : ""}`}>
        <header className="rd-mission">
          <div>
            <h2>
              {run?.brief?.decision || policy?.objective || "Define the next commercial decision"}
            </h2>
            <p>
              {policy?.objective ||
                "Add a business objective and a bounded research allowance to frame a useful investigation."}
            </p>
          </div>
          <div className="rd-mission-actions">
            <Button
              variant="ghost"
              className="ri-command-trigger"
              onClick={() => {
                commandTrigger.current = document.activeElement as HTMLElement;
                setCommand(true);
              }}
              aria-label="Search research and commands"
            >
              <Search size={14} aria-hidden="true" />
              <kbd>Ctrl K</kbd>
            </Button>
            {(view.canConfigure || sample) && (
              <Dialog open={settings} onOpenChange={setSettings}>
                <DialogTrigger asChild>
                  <Button variant="outline">Research settings</Button>
                </DialogTrigger>
                <DialogContent
                  className={`research-design-scope rd-config-dialog${portalTheme}`}
                  onCloseAutoFocus={
                    marketMode
                      ? (event) => {
                          event.preventDefault();
                          const opener = trigger.current;
                          requestAnimationFrame(() => {
                            if (opener?.isConnected && opener.getClientRects().length)
                              opener.focus({ preventScroll: true });
                            else
                              engineElement.current
                                ?.querySelector<HTMLButtonElement>(".mw-filter-trigger")
                                ?.focus({ preventScroll: true });
                          });
                        }
                      : undefined
                  }
                >
                  <DialogHeader>
                    <DialogTitle>Research settings</DialogTitle>
                    <DialogDescription>
                      Set the objective, source permissions and maximum research allowance.
                    </DialogDescription>
                  </DialogHeader>
                  <ResearchConfiguration
                    view={view}
                    actorId={actorId}
                    sample={sample}
                    pending={pending}
                    error={error}
                    send={send}
                    onError={setError}
                  />
                </DialogContent>
              </Dialog>
            )}
            <Button
              disabled={pending || (run?.status === "active" && view.readOnly)}
              title={
                sample
                  ? "Illustrative preview. Connect a business to run research."
                  : view.reason || undefined
              }
              onClick={() =>
                run?.status === "active"
                  ? void send({ action: "cancel", runId: run.id })
                  : setPreflight(true)
              }
            >
              {pending ? "Saving…" : run?.status === "active" ? "Stop research" : "Run research"}
            </Button>
          </div>
        </header>
        {marketMode ? (
          <details className="mw-mission-context mw-disclosure mw-disclosure-compact">
            <MarketDisclosureSummary
              icon={Workflow}
              title="Mission context & research process"
              description="How this mission uses your business context."
            />
            {missionContext}
            {run && (
              <ResearchOrchestration key={`orchestration:${run.id}`} run={run} sample={sample} />
            )}
          </details>
        ) : (
          <div className="ri-desktop-context">{missionContext}</div>
        )}
        {!marketMode && (
          <details className="ri-mobile-context">
            <summary>
              <span>Scope &amp; limits</span>
              <span>
                {businessName} · {policy?.horizon || "Horizon not set"}
                <ChevronDown size={12} aria-hidden="true" />
              </span>
            </summary>
            {missionContext}
          </details>
        )}
      </Card>
    </MissionFrame>
  );
  return (
    <section
      ref={engineElement}
      className="rd-engine"
      aria-label="Research intelligence"
      onClickCapture={(event) => {
        if (inspection || command || settings || preflight) return;
        const opener = (event.target as HTMLElement).closest("button, a, summary");
        if (opener instanceof HTMLElement) trigger.current = opener;
      }}
    >
      {!marketMode && missionPanel}
      {navigation}
      {run && !detailCandidateId && !marketMode && (
        <ResearchOrchestration key={`orchestration:${run.id}`} run={run} sample={sample} />
      )}
      {!sample && (
        <p className="rd-state">
          {run
            ? `${humanLabel(run.status)} · ${humanLabel(run.phase)}`
            : "Research has not started"}
          {view.reason && (
            <>
              {" "}
              · {view.reason} <Link href={`${base}/channels`}>Review connections</Link>
            </>
          )}
        </p>
      )}
      <Dialog open={preflight} onOpenChange={setPreflight}>
        <DialogContent
          className={`research-design-scope rd-config-dialog ri-run-dialog${portalTheme}`}
          onCloseAutoFocus={
            marketMode
              ? (event) => {
                  event.preventDefault();
                  const opener = trigger.current;
                  requestAnimationFrame(() => {
                    if (opener?.isConnected && opener.getClientRects().length)
                      opener.focus({ preventScroll: true });
                    else
                      engineElement.current
                        ?.querySelector<HTMLButtonElement>(
                          ".mw-page-actions [data-variant='default']",
                        )
                        ?.focus({ preventScroll: true });
                  });
                }
              : undefined
          }
        >
          <DialogHeader>
            <DialogTitle>Start a research mission</DialogTitle>
            <DialogDescription>
              Use the saved objective, approved models, source permissions, and stopping limits.
            </DialogDescription>
          </DialogHeader>
          <RunPreflight
            run={run}
            policy={policy}
            sample={sample}
            pending={pending}
            canConfigure={view.canConfigure || sample}
            available={view.available && !view.readOnly && !!policy}
            start={() => {
              setPreflight(false);
              void send({ action: "start", requestId: crypto.randomUUID() });
            }}
            settings={() => {
              setPreflight(false);
              setSettings(true);
            }}
          />
          {!sample && view.reason && <p className="rd-notice">{view.reason}</p>}
        </DialogContent>
      </Dialog>
      {command && (
        <ResearchCommandMenu
          key={`command:${selected}`}
          run={run}
          base={base}
          open={command}
          light
          canConfigure={view.canConfigure || sample}
          onOpenChange={setCommand}
          inspect={inspect}
          preflight={() => setPreflight(true)}
          settings={() => setSettings(true)}
          restoreFocus={() => requestAnimationFrame(() => commandTrigger.current?.focus())}
        />
      )}
      {!sample && view.readOnly && (
        <p className="rd-state">
          Read-only access. Research configuration, investigation and experiment creation require an
          authorized editor.
        </p>
      )}
      {run &&
        (run.status === "stale_context" ||
          run.status === "budget_reached" ||
          run.tasks.some((t) => t.status === "failed")) && (
          <p className="rd-notice">
            {run.status === "stale_context"
              ? "Business context changed. Review this saved evidence before starting a fresh investigation."
              : run.status === "budget_reached"
                ? "Research stopped at its allowance. Available findings remain inspectable; missing evidence is unresolved."
                : "Some tasks failed. Available findings remain inspectable; review failures in Run details."}{" "}
            {run.stopReason}
          </p>
        )}
      {error && !settings && (
        <p role="alert" className="rd-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="rd-notice">
          {notice} <Link href={`${base}/delivery?tab=experiments`}>Open Experiments</Link>
        </p>
      )}
      <div className="rd-work-area">
        <div className="rd-main">
          {marketMode ? (
            <MarketWorkspace
              heading={embedded && marketMode === "customers" ? "Customers" : undefined}
              run={run}
              runs={view.runs}
              mode={marketMode}
              inspect={inspect}
              investigate={() => setPreflight(true)}
              configure={view.canConfigure || sample ? () => setSettings(true) : undefined}
              researchAction={() =>
                run?.status === "active"
                  ? void send({ action: "cancel", runId: run.id })
                  : setPreflight(true)
              }
              actionLabel={
                pending
                  ? "Saving…"
                  : run?.status === "active"
                    ? "Stop research"
                    : "New investigation"
              }
              actionDisabled={pending || (run?.status === "active" && view.readOnly)}
              sample={sample}
            />
          ) : !run ? (
            <div className="rd-empty rd-first-run">
              <h3>
                {initialRunId
                  ? "This research run is unavailable"
                  : "Start with a decision worth investigating"}
              </h3>
              <p>
                {initialRunId
                  ? "Return to the latest briefing or choose another saved mission."
                  : "Research will use your business knowledge, past experiments and permitted sources. Missing economics stay visible."}
              </p>
              <Button asChild variant="outline">
                <Link
                  href={
                    initialRunId
                      ? `${base}/research`
                      : `${base}/${sample ? "intelligence" : "memory"}`
                  }
                >
                  {initialRunId ? "Open latest briefing" : "Review business context"}
                </Link>
              </Button>
            </div>
          ) : detailCandidateId ? (
            detailCandidate ? (
              <OpportunityDetail
                run={run}
                candidate={detailCandidate}
                base={base}
                sample={sample}
                pending={pending}
                readOnly={view.readOnly}
                available={view.available}
                records={records}
                tab={params.get("detail") || "thesis"}
                returnTo={params.get("return")}
                onTab={(detail) => updateUrl({ detail })}
                send={send}
              />
            ) : (
              <div className="rd-empty">
                <h3>Opportunity version unavailable</h3>
                <p>The selected candidate is not recorded in this mission.</p>
                <Link href={`${base}/research?tab=opportunities&run=${run.id}`}>
                  Return to opportunities
                </Link>
              </div>
            )
          ) : tab === "research" ? (
            <ResearchBriefing
              run={run}
              runs={view.runs}
              base={base}
              sample={sample}
              inspect={inspect}
            />
          ) : tab === "opportunities" ? (
            <Card className="rd-panel">
              <header>
                <div>
                  <h3>Commercial hypotheses</h3>
                  <p>Compare evidence, economic scenarios and the most informative next test.</p>
                </div>
              </header>
              <OpportunityTable run={run} base={base} inspect={inspect} searchable />
            </Card>
          ) : (
            <ResearchFindings run={run} tab={tab} inspect={inspect} />
          )}
          {run && !detailCandidateId && (
            <div className={`rd-contextual${marketMode ? " mw-supporting-records" : ""}`}>
              <details className={marketMode ? "mw-disclosure" : undefined}>
                {marketMode ? (
                  <MarketDisclosureSummary
                    icon={Files}
                    title="Evidence and sources"
                    description="Original records used across this mission."
                    meta={`${run.context.evidence.length} sources`}
                  />
                ) : (
                  <summary>
                    Evidence and sources <span>{run.context.evidence.length}</span>
                  </summary>
                )}
                <MarketDisclosureBody enabled={!!marketMode} className="mw-source-list">
                  {run.context.evidence.map((source) => (
                    <button
                      key={source.id}
                      className="rd-source-summary"
                      onClick={() => inspect({ kind: "evidence", id: source.id })}
                    >
                      <strong>{source.locator || source.sourceId}</strong>
                      <span className="rd-meta">
                        {humanLabel(source.kind)} · {researchDate(source.sourceDate)}
                      </span>
                      {marketMode && <ArrowRight size={14} aria-hidden="true" />}
                    </button>
                  ))}
                </MarketDisclosureBody>
              </details>
              <details className={marketMode ? "mw-disclosure" : undefined}>
                {marketMode ? (
                  <MarketDisclosureSummary
                    icon={History}
                    title="Run details and history"
                    description="Saved cycles, research steps and recorded costs."
                    meta={`${view.runs.length} ${view.runs.length === 1 ? "cycle" : "cycles"}`}
                  />
                ) : (
                  <summary>Run details and history</summary>
                )}
                <MarketDisclosureBody enabled={!!marketMode}>
                  <RunDetails run={run} sample={sample} />
                  {view.runs.length > 1 && (
                    <label className="rd-history">
                      Saved mission
                      <select
                        value={run.id}
                        onChange={(e) => {
                          setSelected(e.target.value);
                          const next = new URLSearchParams(params);
                          next.delete("inspect");
                          next.delete("inspectKind");
                          next.set("run", e.target.value);
                          router.replace(`?${next}`, { scroll: false });
                        }}
                      >
                        {view.runs.map((r) => (
                          <option key={r.id} value={r.id}>
                            {researchDate(r.createdAt)} · {r.brief?.decision || humanLabel(r.phase)}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </MarketDisclosureBody>
              </details>
            </div>
          )}
        </div>
      </div>
      {marketMode && missionPanel}
      <Sheet
        open={!!inspection}
        onOpenChange={(open) => {
          if (!open) closeInspector();
        }}
      >
        <SheetContent
          className={`research-design-scope rd-inspection-sheet${portalTheme}`}
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            const opener = trigger.current;
            requestAnimationFrame(() => {
              if (opener?.isConnected) opener.focus({ preventScroll: true });
              else
                engineElement.current
                  ?.querySelector<HTMLButtonElement>(".ri-command-trigger")
                  ?.focus();
            });
          }}
        >
          <SheetHeader>
            <SheetTitle>{inspectionTitle}</SheetTitle>
            <SheetDescription>Source context and limitations for this decision.</SheetDescription>
          </SheetHeader>
          {inspectionBody}
        </SheetContent>
      </Sheet>
    </section>
  );
}
