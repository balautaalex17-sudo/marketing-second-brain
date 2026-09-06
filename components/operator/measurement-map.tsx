import type { MonitorMetric } from "@/lib/operator/overview-catalog";

const stages = [
  {
    id: "clicks",
    name: "Traffic",
    label: "Clicks",
    value: "112,125",
    note: "Funnel sample",
    tone: "blue",
  },
  {
    id: "conversions",
    name: "Acquisition",
    label: "Conversions",
    value: "9,842",
    note: "Headline sample",
    tone: "purple",
  },
  {
    id: "revenue",
    name: "Revenue",
    label: "Revenue",
    value: "—",
    note: "Needs payment records",
    tone: "empty",
  },
  {
    id: "retention-rate",
    name: "Retention",
    label: "Retention rate",
    value: "—",
    note: "Needs customer history",
    tone: "empty",
  },
];

export function MeasurementMap({
  metrics,
  onInspect,
  compact = false,
}: {
  metrics: MonitorMetric[];
  onInspect: (metric: MonitorMetric) => void;
  compact?: boolean;
}) {
  return (
    <section
      className={`ov-journey ${compact ? "ov-journey-compact" : "mk-panel"}`}
      aria-label="Customer journey"
    >
      {!compact ? (
        <div className="mk-panel-heading">
          <h2 id="ov-journey-title">Customer journey</h2>
          <span className="ov-caption">From first visit to returning customer</span>
        </div>
      ) : null}
      <div
        className="ov-journey-scroll"
        role="region"
        aria-label="Customer journey measurement map"
        tabIndex={0}
      >
        <div className="ov-journey-canvas">
          <svg
            className="ov-journey-ribbons"
            viewBox="0 0 1200 176"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ov-flow-blue" x1="0" x2="1">
                <stop stopColor="#c5ebfb" />
                <stop offset=".5" stopColor="#d4cbfa" />
                <stop offset="1" stopColor="#ede9f9" stopOpacity=".2" />
              </linearGradient>
              <linearGradient id="ov-flow-purple" x1="0" x2="1">
                <stop stopColor="#d9ccfa" />
                <stop offset="1" stopColor="#eee9fa" stopOpacity=".3" />
              </linearGradient>
              <pattern
                id="ov-flow-unmeasured"
                width="8"
                height="8"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(25)"
              >
                <path d="M0 0V8" stroke="#d9dce4" strokeWidth="1.5" />
              </pattern>
              <linearGradient id="ov-flow-mask">
                <stop stopColor="white" />
                <stop offset="1" stopColor="black" />
              </linearGradient>
              <mask id="ov-flow-fade">
                <rect width="1200" height="176" fill="url(#ov-flow-mask)" />
              </mask>
            </defs>
            <path
              d="M12 22C175 22 185 59 360 59S535 86 690 86H1188V114H690C535 114 510 94 360 94S175 63 12 63Z"
              fill="url(#ov-flow-blue)"
            />
            <path
              d="M12 77C160 77 205 111 360 111S535 105 690 105H1188V130H690C535 130 515 141 360 141S165 109 12 109Z"
              fill="url(#ov-flow-purple)"
            />
            <path
              d="M12 126C160 126 190 155 360 155S535 136 690 136H1188V149H690C535 149 510 168 360 168S165 145 12 145Z"
              fill="#e6e1f5"
              opacity=".6"
            />
            <path d="M600 76H1188V154H600Z" fill="url(#ov-flow-unmeasured)" opacity=".48" />
            <path
              d="M12 22C175 22 185 59 360 59S535 86 690 86H1188"
              fill="none"
              stroke="#a9dcef"
              mask="url(#ov-flow-fade)"
            />
            {[150, 450, 750, 1050].map((x, index) => (
              <g key={x}>
                <path
                  d={`M${x} 14V171`}
                  stroke={index < 2 ? "#c7c1dd" : "#d8dbe2"}
                  strokeDasharray={index < 2 ? undefined : "3 5"}
                />
                <circle
                  cx={x}
                  cy={index === 0 ? 34 : index === 1 ? 64 : 86}
                  r="5"
                  fill="white"
                  stroke={index === 0 ? "#169fe5" : index === 1 ? "#8961e9" : "#bfc4d1"}
                  strokeWidth="2"
                />
              </g>
            ))}
          </svg>
          <div className="ov-journey-stages">
            {stages.map((stage, index) => (
              <button
                className={`ov-journey-stage ov-journey-${stage.tone}`}
                key={stage.id}
                aria-label={`Inspect ${stage.label} in customer journey`}
                onClick={() => {
                  const metric = metrics.find((item) => item.id === stage.id);
                  if (metric) onInspect(metric);
                }}
              >
                <span className="ov-journey-stage-name">
                  <span>0{index + 1}</span>
                  {stage.name}
                </span>
                <strong>{stage.value}</strong>
                <span className="ov-journey-label">{stage.label}</span>
                <small>{stage.note}</small>
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="ov-journey-note">
        Reference values use separate reporting samples. The diagram shows the journey stages, not
        measured attribution.
      </p>
    </section>
  );
}
