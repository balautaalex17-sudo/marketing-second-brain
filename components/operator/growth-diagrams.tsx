"use client";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
export type JourneyStage = { label: string; issue?: string };
export type PlanStep = { label: string; summary: string; detail: string };
export type KnowledgeEntry = { label: string; statement: string; source: string; date: string };

function useArtEntrance() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        element.classList.add("gv-art-ready");
        observer.disconnect();
      },
      { threshold: 0.15 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return ref;
}

// The inset enlarges the flagged stage; it does not encode measured loss.
export function BottleneckPath({ stages }: { stages: readonly JourneyStage[] }) {
  const entrance = useArtEntrance();
  const issues = stages.flatMap((stage, index) => (stage.issue ? [{ ...stage, index }] : []));
  return (
    <div ref={entrance} className="gv-checkpoint" aria-label="Where the issue appears">
      <div className="gv-checkpoint-route">
        {stages.map((stage, index) => (
          <div
            key={index}
            className={
              stage.issue ? "gv-checkpoint-stop gv-checkpoint-selected" : "gv-checkpoint-stop"
            }
          >
            <span>{stage.label}</span>
            <i aria-hidden="true" />
          </div>
        ))}
      </div>
      {issues.length ? (
        issues.map((stage) => (
          <div
            className="gv-checkpoint-inset"
            key={stage.index}
            style={
              {
                "--checkpoint-origin": ((stage.index + 0.5) / stages.length) * 100 + "%",
              } as CSSProperties
            }
          >
            <svg
              className="gv-checkpoint-leaders"
              viewBox="0 0 360 15"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d={`M${((stage.index + 0.5) / stages.length) * 360 - 3} 0L18 15M${((stage.index + 0.5) / stages.length) * 360 + 3} 0L342 15`}
                fill="none"
                stroke="#e0c9c1"
                strokeWidth=".8"
              />
            </svg>
            <div className="gv-checkpoint-window">
              <svg
                className="gv-checkpoint-frame"
                viewBox="0 0 360 76"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect x="1" y="1" width="358" height="74" rx="5" fill="#fefcfb" stroke="#d6dce4" />
                <path
                  d="M1 13V6Q1 1 6 1H14M346 1H354Q359 1 359 6V13M1 63V70Q1 75 6 75H14M346 75H354Q359 75 359 70V63"
                  fill="none"
                  stroke="#c58c7c"
                  strokeWidth="1.3"
                />
                <path d="M14 15H18M22 15H26M30 15H34" stroke="#d6b9af" strokeWidth=".8" />
              </svg>
              <div className="gv-checkpoint-title">
                <strong>{stage.label}</strong>
                <span aria-hidden="true">{String(stage.index + 1).padStart(2, "0")}</span>
              </div>
              <span className="gv-checkpoint-issue">{stage.issue}</span>
            </div>
          </div>
        ))
      ) : (
        <span className="gv-checkpoint-empty">No constraint identified yet.</span>
      )}
    </div>
  );
}
export function ExperimentSplice({ steps }: { steps: readonly PlanStep[] }) {
  const entrance = useArtEntrance();
  const [selected, setSelected] = useState(0);
  return (
    <div ref={entrance} className="gv-rehearsal">
      <div className="gv-stage" role="group" aria-label="Experiment storyboard">
        {steps.map((step, index) => (
          <button
            type="button"
            key={step.label}
            className="gv-scene"
            style={{ "--scene": index } as CSSProperties}
            aria-pressed={selected === index}
            aria-label={step.label + ": " + step.summary}
            onClick={() => {
              setSelected(index);
            }}
          >
            <svg
              className="gv-scene-paper"
              viewBox="0 0 140 112"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M7 12H127L135 20V109H7Z" fill="#f1f3f6" stroke="#e0e4eb" />
              <path d="M5 8H125L133 16V106H5Z" fill="#fafbfc" stroke="#dce1e9" />
              <path
                d="M3 4H123L131 12V103H3Z"
                fill={index === 1 ? "#f9f7fd" : index === 2 ? "#f7fafd" : "#fdfdfe"}
                stroke="#cdd5e1"
              />
              <path d="M123 4V12H131" fill="#eee9f7" stroke="#cdd5e1" />
              <path d="M12 25H120M12 87H120" stroke="#e6e8ee" />
              <path d="M12 14H15M18 14H21M24 14H27" stroke="#b8abc9" />
              <path d="M12 95H24M28 95H33" stroke="#bfafda" />
              <path d="M109 93V97M113 93V97M117 93V97" stroke="#d2d9e3" />
              <path
                className="gv-fold-spine"
                d="M5 30V78M8 30V78"
                stroke="#d3c7e4"
                strokeWidth=".7"
              />
              <path
                className="gv-scene-ink"
                d="M12 87H120"
                stroke={index === 2 ? "#8daac4" : "#b19aca"}
                strokeWidth="1.4"
              />
            </svg>
            <span className="gv-scene-number">0{index + 1}</span>
            <strong>{step.label}</strong>
            <span className="gv-scene-summary">{step.summary}</span>
          </button>
        ))}
      </div>
      <div className="gv-rehearsal-controls">
        <span>Proposed</span>
      </div>
    </div>
  );
}
export function LearningRevision({
  before,
  after,
}: {
  before: KnowledgeEntry;
  after: KnowledgeEntry | null;
}) {
  const entrance = useArtEntrance();
  const paperId = useId();
  const [compare, setCompare] = useState(false);
  const [turn, setTurn] = useState(0);
  return (
    <div ref={entrance} className={"gv-notebook " + (compare ? "gv-comparing" : "")}>
      <div className="gv-book">
        <svg
          className="gv-book-cover"
          viewBox="0 0 360 144"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={paperId} x1="0" x2="1">
              <stop offset="0" stopColor="#fdfcfe" />
              <stop offset=".45" stopColor="#fdfcfe" />
              <stop offset=".49" stopColor="#e9e4ef" />
              <stop offset=".51" stopColor="#eeeaf4" />
              <stop offset=".56" stopColor="#fff" />
              <stop offset="1" stopColor="#fcfbfe" />
            </linearGradient>
          </defs>
          <path
            d="M4 12Q92 2 180 13Q268 2 356 12V136Q270 129 180 140Q90 129 4 136Z"
            fill="#e5dfec"
            stroke="#cec5db"
          />
          <path
            d="M8 10Q94 1 180 12Q266 1 352 10V133Q268 125 180 138Q92 125 8 133Z"
            fill="#fff"
            stroke="#d9d2e2"
          />
          <path
            d="M10 7Q95-1 180 10Q265-1 350 7V129Q266 121 180 134Q94 121 10 129Z"
            fill={`url(#${paperId})`}
            stroke="#dcd5e5"
          />
          <path d="M180 12V132" stroke="#c6bbd3" />
          <path d="M175 16V123M185 16V123" stroke="#e9e3f0" />
          <path d="M22 34H160M200 34H338M22 106H160M200 106H338" stroke="#eeeaf3" />
          <path
            d="M15 130Q90 124 172 135M16 133Q90 127 170 137M190 135Q270 124 344 130M192 138Q270 128 344 133"
            stroke="#d9d1e3"
            fill="none"
          />
          <path d="M318 4V27L323 23L328 27V4" fill="#cbbcdf" />
          <path d="M26 119H33M37 119H40M317 119H324M328 119H331" stroke="#cabdda" />
          {[28, 46, 64, 82, 100, 118].map((y) => (
            <path key={y} d={`M177 ${y}q3 2 6 0`} stroke="#bdb0ce" fill="none" />
          ))}
        </svg>
        <div className="gv-book-page gv-book-before">
          <span>{before.label}</span>
          <strong>{before.statement}</strong>
          <small>{compare ? before.source : before.date}</small>
        </div>
        <div className="gv-book-page gv-book-after">
          <span>{after?.label ?? "Next learning"}</span>
          <strong>{after?.statement ?? "No new learning yet"}</strong>
          <small>{after ? (compare ? after.source : after.date) : "Awaiting evidence"}</small>
          <svg className="gv-pencil" viewBox="0 0 100 5" aria-hidden="true">
            <path d="M2 3Q47 0 97 2" stroke="#a28acb" strokeWidth="2" fill="none" />
          </svg>
        </div>
        {after ? (
          <div key={turn} className="gv-page-motion" aria-hidden="true">
            <svg className="gv-page-corner" viewBox="0 0 40 40">
              <path d="M2 2H38V38Q22 22 2 2Z" fill="#e4d9ef" opacity=".6" />
              <path d="M2 2Q30 3 38 38Q33 12 2 2Z" fill="#fff" stroke="#c8b9d9" />
            </svg>
            <svg
              className="gv-turning-page"
              viewBox="0 0 160 124"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 5Q70-3 158 1V118Q75 108 0 123Z" fill="#faf8fd" stroke="#d5cbdF" />
              <path d="M18 26H135M18 39H113M18 52H126M18 94H135M18 99H135" stroke="#e1d8eb" />
              <path d="M6 9V115" stroke="#e8e1ef" />
            </svg>
          </div>
        ) : null}
      </div>
      <div className="gv-book-controls">
        <button type="button" aria-pressed={compare} onClick={() => setCompare(!compare)}>
          {compare ? "Show dates" : "Compare sources"}
        </button>
        <button type="button" onClick={() => setTurn(turn + 1)} disabled={!after}>
          Turn page <span aria-hidden="true">↻</span>
        </button>
      </div>
    </div>
  );
}
export function EvidenceSeam({ broken }: { broken: boolean }) {
  return (
    <svg viewBox="0 0 62 40" width="62" height="40" aria-hidden="true">
      <rect x="13" y="3" width="42" height="29" rx="3" fill="#f1edf8" stroke="#d5c9e8" />
      <rect x="7" y="8" width="42" height="29" rx="3" fill="#f7faff" stroke="#c3d4e4" />
      <path d="M15 16H39M15 21H34M15 26H28" stroke={broken ? "#a391be" : "#71a0bf"} />
    </svg>
  );
}
export function EvidenceTray<T extends string>({
  checks,
  onInspect,
}: {
  checks: readonly { id: T; label: string; state: string; detail: string; broken: boolean }[];
  onInspect: (id: T) => void;
}) {
  const [selected, setSelected] = useState<T | null>(null);
  const active = checks.find((item) => item.id === selected);
  return (
    <div className="gv-evidence-tray">
      <div className="gv-slides" role="group" aria-label="Evidence trust checks">
        {checks.map((item, index) => (
          <button
            type="button"
            className="gv-slide"
            key={item.id}
            style={{ "--slide": index } as CSSProperties}
            aria-pressed={selected === item.id}
            aria-label={"Select " + item.label.toLowerCase() + ": " + item.state.toLowerCase()}
            onClick={() => setSelected(selected === item.id ? null : item.id)}
          >
            <svg viewBox="0 0 170 66" preserveAspectRatio="none" aria-hidden="true">
              <path
                d="M1 8Q1 1 8 1H51L62 8H162Q169 8 169 15V58Q169 65 162 65H8Q1 65 1 58Z"
                fill={index % 2 ? "#f0ebf9" : "#edf4fa"}
                stroke="#cbd4e0"
              />
              <path d="M13 14H38" stroke="#b4a0d2" />
            </svg>
            <span>
              {item.label}
              <small>{item.state}</small>
            </span>
          </button>
        ))}
      </div>
      {active ? (
        <div className="gv-slide-detail" role="status">
          <strong>
            {active.label}: {active.state}
          </strong>
          <p>{active.detail}</p>
          <button type="button" className="op-text-link" onClick={() => onInspect(active.id)}>
            Inspect evidence <span aria-hidden="true">↗</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
