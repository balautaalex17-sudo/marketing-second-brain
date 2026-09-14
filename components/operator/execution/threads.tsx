"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  currentVersion,
  label,
  type Command,
  type ExecutionRecord,
} from "@/lib/execution/contracts";
import {
  laneLabel,
  threadCommand,
  threadSteps,
  appFilterQuery,
  type ExecutionApp,
  type MediaLane,
  type ThreadStep,
  type ThreadTemplate,
} from "@/lib/execution/threads";

function Mark({ kind }: { kind: ThreadStep["kind"] | "thread" | "video" }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "algorithm" ? (
        <>
          <path d="m8 5-6 7 6 7m8-14 6 7-6 7m-3-15-2 16" />
        </>
      ) : kind === "agent" ? (
        <>
          <rect x="4" y="6" width="16" height="14" rx="4" />
          <path d="M12 3v3m-4 5v2m8-2v2m-7 3h6" />
        </>
      ) : kind === "reviewer" ? (
        <>
          <path d="m5 12 4 4L19 6" />
          <path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
        </>
      ) : kind === "connector" ? (
        <>
          <path d="M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-12 0V8Zm6 9v4" />
        </>
      ) : kind === "video" ? (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="m10 8 6 4-6 4Z" />
        </>
      ) : (
        <>
          <path d="M5 5h14M5 10h14M5 15h9M5 20h5" />
        </>
      )}
    </svg>
  );
}

const starters: { id: ThreadTemplate; label: string; prompt: string }[] = [
  {
    id: "video",
    label: "Video & social",
    prompt:
      "Prepare a short product video with a script, captions and a publishing plan for each app.",
  },
  {
    id: "campaign",
    label: "Campaign",
    prompt:
      "Prepare an evidence-backed campaign with creative variants, approvals and a measurement plan.",
  },
  {
    id: "stats",
    label: "Check performance",
    prompt:
      "Check performance, data freshness and attribution. Explain what changed, what remains unknown and what to investigate next.",
  },
  {
    id: "research",
    label: "Research",
    prompt: "Investigate the current growth bottleneck with a bounded customer research plan.",
  },
  {
    id: "content",
    label: "Copy & content",
    prompt:
      "Prepare channel-specific copy using the current offer, source evidence and brand guidelines.",
  },
];

export function ExecutionThreads({
  records,
  selected,
  lane,
  base,
  demo,
  disabled,
  create,
  app,
  initiallyComposing = false,
}: {
  records: ExecutionRecord[];
  selected?: ExecutionRecord;
  lane: MediaLane;
  base: string;
  demo: boolean;
  disabled: boolean;
  create: (command: Command) => Promise<boolean>;
  app: ExecutionApp;
  initiallyComposing?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [composing, setComposing] = useState(initiallyComposing);
  const shown = records.filter((r) =>
    currentVersion(r).plan.title.toLowerCase().includes(query.toLowerCase()),
  );
  const active = selected ?? records[0];
  return (
    <div className="xt-shell">
      <aside className="xt-sidebar" aria-label={`${laneLabel(lane)} threads`}>
        <div className="xt-sidebar-head">
          <span>
            {laneLabel(lane)} threads <small>{records.length}</small>
          </span>
          <button
            className="xt-icon-button"
            aria-label="Compose a new thread"
            onClick={() => setComposing(true)}
            disabled={disabled}
          >
            +
          </button>
        </div>
        <label className="xt-search">
          Find work
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search threads"
          />
        </label>
        <nav aria-label="Execution threads" className="xt-thread-list">
          {shown.map((record) => (
            <Link
              key={record.id}
              href={`${base}/execution?view=threads&lane=${lane}&record=${record.id}${appFilterQuery(app)}`}
              aria-current={!composing && active?.id === record.id ? "page" : undefined}
              onClick={() => setComposing(false)}
            >
              <span className="xt-thread-title">
                <Mark kind="thread" />
                {currentVersion(record).plan.title}
              </span>
              <span className="xt-thread-meta">
                <span className={`xt-dot xt-dot-${record.state}`} />
                {label(record.state)}
                <span>v{currentVersion(record).number}</span>
              </span>
            </Link>
          ))}
          {!shown.length && (
            <p className="xt-muted">
              {query
                ? "No matching threads. Try another title."
                : "Start a thread to plan work in this lane."}
            </p>
          )}
        </nav>
        <div className="xt-sidebar-foot">
          <span className="xt-dot" />
          {demo ? "Demo workspace" : "Guided workspace"}
          <p>
            {lane === "paid"
              ? "Campaigns, audiences, budgets and paid performance."
              : "Content, owned channels, research and organic performance."}
          </p>
        </div>
      </aside>
      <div className="xt-conversation">
        {active && !composing ? (
          <Thread
            key={`${active.id}:${active.revision}`}
            record={active}
            base={base}
            lane={lane}
            demo={demo}
            app={app}
          />
        ) : (
          <div className="xt-welcome">
            <Mark kind="thread" />
            <h2>What should we work on?</h2>
            <p>Start with an outcome. Keep the plan, the work and the evidence together.</p>
          </div>
        )}
        <Composer
          key={`${lane}:${composing}`}
          lane={lane}
          demo={demo}
          disabled={disabled}
          focusOnMount={composing}
          onCreate={async (command) => {
            const saved = await create(command);
            if (saved) setComposing(false);
            return saved;
          }}
        />
      </div>
    </div>
  );
}

function Thread({
  record,
  base,
  lane,
  demo,
  app,
}: {
  record: ExecutionRecord;
  base: string;
  lane: MediaLane;
  demo: boolean;
  app: ExecutionApp;
}) {
  const version = currentVersion(record);
  const steps = useMemo(() => threadSteps(record), [record]);
  const [playback, setPlayback] = useState({
    playing: false,
    started: false,
    index: 0,
    chars: 0,
    reduced: false,
  });
  const current = steps[playback.index]!;
  const detailHref = (section: string) =>
    `${base}/execution?view=queue&lane=${lane}&record=${record.id}&section=${section}${appFilterQuery(app)}`;
  useEffect(() => {
    if (!playback.playing) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => {
      if (media.matches)
        setPlayback((p) => ({
          ...p,
          playing: false,
          reduced: true,
          chars: steps[p.index]!.summary.length,
        }));
    };
    media.addEventListener("change", finish);
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setPlayback((p) => {
        const length = steps[p.index]!.summary.length;
        if (p.chars < length + 72) return { ...p, chars: p.chars + 4 };
        if (p.index === steps.length - 1) return { ...p, playing: false, chars: length };
        return { ...p, index: p.index + 1, chars: 0 };
      });
    }, 32);
    return () => {
      window.clearInterval(timer);
      media.removeEventListener("change", finish);
    };
  }, [playback.playing, steps]);
  function replay() {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setPlayback({
      playing: !reduced,
      started: true,
      index: 0,
      chars: reduced ? steps[0]!.summary.length : 0,
      reduced,
    });
  }
  return (
    <>
      <header className="xt-thread-header">
        <div>
          <span className="xt-muted">
            {laneLabel(lane)} / {label(record.workType)}
          </span>
          <h2>{version.plan.title}</h2>
        </div>
        <Link href={detailHref("brief")} className="xt-text-button">
          Open plan ↗
        </Link>
      </header>
      <div className="xt-messages">
        <div className="xt-user-message">
          <span>
            {version.author} <small>· version {version.number}</small>
          </span>
          <p>{version.plan.objective}</p>
        </div>
        <div className="xt-agent-intro">
          <span className="xt-agent-avatar" aria-hidden="true">
            O
          </span>
          <div>
            <strong>Operator</strong>
            <p>
              {demo
                ? "Here is the work behind this plan. Expand a step to inspect the inputs, outputs and what needs attention."
                : "Follow this record from its source evidence to its outcome. Agent runs and app receipts appear only when recorded."}
            </p>
          </div>
        </div>
        <div className="xt-trace-header">
          <span>
            <Mark kind="thread" />
            {steps.length} steps <span className="xt-muted">· version {version.number}</span>
          </span>
          {demo && (
            <button className="xt-text-button" onClick={replay} disabled={playback.playing}>
              ▷ {playback.started ? "Replay walkthrough" : "Watch demo replay"}
            </button>
          )}
        </div>
        {playback.started && (
          <div className="xt-replay" aria-label="Demo walkthrough">
            <div className="xt-replay-top">
              <span className={playback.playing ? "xt-replaying" : ""}>
                <span className="xt-dot" />
                Demo replay · no jobs run
              </span>
              <div>
                {playback.playing ? (
                  <button onClick={() => setPlayback((p) => ({ ...p, playing: false }))}>
                    Pause replay
                  </button>
                ) : playback.reduced ? (
                  <span>Reduced motion · full text</span>
                ) : playback.index === steps.length - 1 &&
                  playback.chars >= current.summary.length ? (
                  <span>Replay complete</span>
                ) : (
                  <button
                    onClick={() => {
                      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
                        setPlayback((p) => ({ ...p, playing: true }));
                    }}
                  >
                    Resume replay
                  </button>
                )}
                <button
                  onClick={() =>
                    setPlayback({
                      playing: false,
                      started: false,
                      index: 0,
                      chars: 0,
                      reduced: false,
                    })
                  }
                >
                  Close replay
                </button>
              </div>
            </div>
            <strong role="status">
              {current.actor} · {current.title}
            </strong>
            <p className="xt-stream" aria-hidden="true">
              {current.summary.slice(0, playback.chars)}
              {playback.playing && <span className="xt-caret" />}
            </p>
            <p className="xt-sr-only">{current.summary}</p>
          </div>
        )}
        <div className="xt-trace" aria-label="Execution steps">
          {steps.map((step, index) => (
            <Step
              key={step.id}
              step={step}
              href={detailHref(step.section)}
              active={playback.playing && playback.index === index}
              initialOpen={
                step.id ===
                (version.plan.assets.some((a) => a.format === "video")
                  ? "video"
                  : record.workType === "monitoring"
                    ? "stats"
                    : "")
              }
            />
          ))}
        </div>
        {version.plan.assets.length > 0 && (
          <div className="xt-artifacts" aria-label="Draft assets">
            {version.plan.assets.map((asset) => (
              <Link key={asset.id} href={detailHref("assets")}>
                <span className="xt-artifact-preview">
                  {asset.format === "image" && /^\/fieldwork\//.test(asset.assetUrl) ? (
                    <Image src={asset.assetUrl} alt="" width={100} height={70} />
                  ) : (
                    <Mark kind={asset.format === "video" ? "video" : "thread"} />
                  )}
                </span>
                <span>
                  <strong>{asset.name}</strong>
                  <small>{label(asset.format)} · supplied draft</small>
                </span>
                <span aria-hidden="true">↗</span>
              </Link>
            ))}
          </div>
        )}
        <details className="xt-audit">
          <summary>
            Recorded activity <span>{record.events.length} events</span>
          </summary>
          <ol>
            {record.events.map((event) => (
              <li key={event.id}>
                <div>
                  <strong>{label(event.action)}</strong>
                  <span>
                    {event.actor} · v{event.version} ·{" "}
                    <time dateTime={event.at}>{event.at.slice(0, 16).replace("T", " ")} UTC</time>
                  </span>
                </div>
                <p>{event.detail}</p>
              </li>
            ))}
          </ol>
          <Link href={`${base}/activity?record=${record.id}`}>Open full Activity ↗</Link>
        </details>
        <footer className="xt-thread-footer">
          <span className="xt-dot" />
          <span>
            {label(record.state)} · {demo ? "Synthetic record" : "Business record"}
          </span>
          <Link href={detailHref("review")}>Review this version ↗</Link>
          <Link href={`${base}/${demo ? "brain?view=learnings" : "memory"}`}>Brain ↗</Link>
          <Link href={`${base}/measurement`}>Measurement ↗</Link>
        </footer>
      </div>
    </>
  );
}

function Step({
  step,
  href,
  active,
  initialOpen,
}: {
  step: ThreadStep;
  href: string;
  active: boolean;
  initialOpen: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <details
      className={`xt-step xt-step-${step.status}${active ? " xt-step-active" : ""}`}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <span className="xt-step-mark">
          <Mark kind={step.kind} />
        </span>
        <span className="xt-step-name">
          <strong>{step.title}</strong>
          <span>
            {step.actor} <small>· {label(step.kind)}</small>
          </span>
        </span>
        <span className="xt-step-state">
          {active
            ? "Replaying"
            : step.status === "blocked"
              ? "Needs attention"
              : label(step.status)}
        </span>
        <svg className="xt-chevron" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path d="m5 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </summary>
      <div className="xt-step-body">
        <p>{step.summary}</p>
        <dl>
          {step.fields.map((entry, index) => (
            <div key={`${entry.label}:${index}`}>
              <dt>{entry.label}</dt>
              <dd>{entry.value}</dd>
            </div>
          ))}
        </dl>
        <Link href={href}>
          {step.section === "review"
            ? "Open exact-version review"
            : step.section === "run"
              ? "Inspect actions & confirmations"
              : step.section === "results"
                ? "Open result record"
                : step.section === "assets"
                  ? "Open assets & variants"
                  : "Inspect or edit the plan"}{" "}
          ↗
        </Link>
      </div>
    </details>
  );
}

function Composer({
  lane,
  demo,
  disabled,
  onCreate,
  focusOnMount,
}: {
  lane: MediaLane;
  demo: boolean;
  disabled: boolean;
  onCreate: (command: Command) => Promise<boolean>;
  focusOnMount: boolean;
}) {
  const [prompt, setPrompt] = useState("");
  const [template, setTemplate] = useState<ThreadTemplate>("custom");
  const [pending, setPending] = useState(false);
  const [chosenApps, setChosenApps] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState(focusOnMount);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (focusOnMount) promptRef.current?.focus();
  }, [focusOnMount]);
  const selectedApps =
    chosenApps ??
    (lane === "paid"
      ? ["Meta Ads", "Google Ads"]
      : template === "video"
        ? ["Instagram Reels", "TikTok", "YouTube Shorts"]
        : ["Website", "email"]);
  const availableApps =
    lane === "paid"
      ? ["Meta Ads", "Google Ads", "TikTok Ads", "YouTube Ads", "LinkedIn Ads"]
      : [
          "Instagram Reels",
          "TikTok",
          "YouTube Shorts",
          "LinkedIn",
          "X",
          "Website",
          "email",
          "Reddit",
        ];
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || !selectedApps.length || disabled || pending) return;
    setPending(true);
    try {
      const command = threadCommand(lane, template, prompt, demo ? "demo" : "authenticated");
      command.plan.channel = selectedApps.join(", ");
      command.plan.assets = command.plan.assets.map((asset) => ({
        ...asset,
        channel: command.plan.channel,
      }));
      if (await onCreate(command)) {
        setPrompt("");
        setExpanded(false);
      }
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      className={`xt-composer${expanded || prompt ? "" : " xt-composer-compact"}`}
      onSubmit={submit}
    >
      <div className="xt-starters" aria-label="Work templates">
        {starters.map((starter) => (
          <button
            type="button"
            key={starter.id}
            aria-pressed={template === starter.id}
            disabled={disabled || pending}
            onClick={() => {
              setTemplate(starter.id);
              setPrompt(starter.prompt);
            }}
          >
            {starter.label}
          </button>
        ))}
      </div>
      <div className="xt-compose-box">
        <label htmlFor="execution-thread-prompt">
          Start a new {laneLabel(lane).toLowerCase()} thread
        </label>
        <textarea
          ref={promptRef}
          id="execution-thread-prompt"
          placeholder={
            lane === "paid"
              ? "Plan a campaign, check ad performance, review spend…"
              : "Make a video, prepare content, check your stats…"
          }
          value={prompt}
          maxLength={4000}
          rows={expanded || prompt ? 2 : 1}
          onFocus={() => setExpanded(true)}
          onChange={(e) => setPrompt(e.target.value)}
          disabled={disabled || pending}
        />
        {(expanded || prompt) && (
          <>
            <details className="xt-app-picker">
              <summary>
                Planned apps{" "}
                <span>
                  {selectedApps.length ? selectedApps.join(" · ") : "Choose at least one app"}
                </span>
              </summary>
              <fieldset disabled={disabled || pending}>
                <legend>Choose destinations for this plan. Apps are not connected.</legend>
                <div>
                  {availableApps.map((app) => (
                    <label key={app}>
                      <input
                        type="checkbox"
                        checked={selectedApps.includes(app)}
                        onChange={(event) =>
                          setChosenApps(
                            event.target.checked
                              ? [...selectedApps, app]
                              : selectedApps.filter((value) => value !== app),
                          )
                        }
                      />
                      {app}
                    </label>
                  ))}
                </div>
              </fieldset>
            </details>
            <div className="xt-compose-actions">
              <span>
                <Mark kind="thread" />
                {demo ? "Demo plan" : "Saved work plan"}
                <span>· {laneLabel(lane)}</span>
              </span>
              <button
                type="submit"
                disabled={!prompt.trim() || !selectedApps.length || disabled || pending}
              >
                {pending ? "Saving…" : "Create thread"}
                <span aria-hidden="true">↑</span>
              </button>
            </div>
          </>
        )}
      </div>
      <p>
        Creates a versioned plan. Agent generation and publishing require connected services and
        approval.
      </p>
    </form>
  );
}
