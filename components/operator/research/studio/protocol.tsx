"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, Globe2, Users, CircleAlert } from "lucide-react";
import type { ResearchProtocol } from "@/lib/research-studio/model";
import {
  approachOptions,
  depthDescriptions,
  legacyApproaches,
  protocolConflicts,
} from "@/lib/research-studio/protocol";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Choicebox, ChoiceboxItem } from "@/components/ui/kibo-choicebox";
import { Combobox } from "@/components/ui/kibo-combobox";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { DateRangePicker } from "@/components/ui/date-range-picker";
import { useStudio } from "./context";
import { Field, Select, Tokens } from "./primitives";
import { ProtocolPresets } from "./protocol-presets";
import { ResearchStatus } from "./research-status";
import "./protocol.css";

type TextKey = {
  [K in keyof ResearchProtocol]: ResearchProtocol[K] extends string ? K : never;
}[keyof ResearchProtocol];
type ListKey = {
  [K in keyof ResearchProtocol]: ResearchProtocol[K] extends string[] ? K : never;
}[keyof ResearchProtocol];
const geographyGroups = [
  { label: "Scope", options: ["Global"] },
  {
    label: "Regions",
    options: [
      "Europe",
      "European Union",
      "North America",
      "Latin America",
      "Asia Pacific",
      "Middle East & Africa",
    ],
  },
  {
    label: "Markets",
    options: [
      "Romania",
      "United Kingdom",
      "United States",
      "Germany",
      "France",
      "Netherlands",
      "Canada",
      "Australia",
    ],
  },
];
const populationGroups = [
  {
    label: "Buyers & users",
    options: [
      "Potential customers",
      "Existing customers",
      "Enterprise buyers",
      "SMB buyers",
      "Consumers",
      "Product users",
    ],
  },
  {
    label: "Organizations",
    options: ["Founders & operators", "Decision makers", "Researchers", "Industry professionals"],
  },
];
const segmentGroups = [
  {
    label: "Company size",
    options: ["Enterprise", "Mid-market", "SMB", "Startups", "Sole traders"],
  },
  {
    label: "Customer relationship",
    options: ["Prospective customers", "New customers", "Returning customers", "Former customers"],
  },
];
function Disclosure({
  title,
  summary,
  children,
  id,
  attention,
}: {
  title: string;
  summary: string;
  children: ReactNode;
  id?: string;
  attention?: boolean;
}) {
  return (
    <details className="rp-section" id={id}>
      <summary>
        <span>
          <strong>{title}</strong>
          {attention ? (
            <ResearchStatus state="Needs input" label={summary} variant="emphasized" compact />
          ) : (
            <span>{summary}</span>
          )}
        </span>
        <ChevronDown size={15} aria-hidden="true" />
      </summary>
      <div className="rp-section-content">{children}</div>
    </details>
  );
}
export function ProtocolInspector() {
  const { item, store } = useStudio();
  const [approachOpen, setApproachOpen] = useState(false);
  if (!item) return null;
  const p = item.protocol;
  const change = <K extends keyof ResearchProtocol>(key: K, value: ResearchProtocol[K]) =>
    store.change(item.id, `Protocol: ${key}`, (next) => {
      next.protocol[key] = value;
    });
  const field = (key: TextKey, label: string, multiline = false) => (
    <Field
      label={label}
      value={p[key]}
      multiline={multiline}
      onChange={(v) => change(key, v as ResearchProtocol[typeof key])}
    />
  );
  const tokens = (key: ListKey, label: string) => (
    <Tokens label={label} values={p[key]} onChange={(v) => change(key, v)} />
  );
  const description =
    approachOptions.find((v) => v.value === p.approach)?.description ||
    legacyApproaches[p.approach] ||
    "Saved research approach.";
  const options: { value: ResearchProtocol["approach"]; description: string }[] = [
    ...approachOptions,
  ];
  if (legacyApproaches[p.approach])
    options.push({ value: p.approach, description: `${description} Saved approach.` });
  const conflicts = protocolConflicts(p);
  const validationSummary = [
    p.corroboration.trim() ? "Corroboration" : "Corroboration missing",
    p.contradictions.trim() ? "Contradiction checks" : "Contradiction checks missing",
  ].join(" · ");
  return (
    <aside className="st-inspector rp-inspector" aria-labelledby="rp-title">
      <header className="rp-heading">
        <h2 id="rp-title">Research protocol</h2>
        <p>Set the boundaries of your investigation.</p>
      </header>
      <ProtocolPresets />
      <div className="rp-primary">
        <div className="rp-field">
          <span className="rp-label">Research approach</span>
          <Popover open={approachOpen} onOpenChange={setApproachOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                className="rp-control rp-approach-trigger"
                aria-label={`Research approach: ${p.approach}`}
              >
                <span>
                  <strong>{p.approach}</strong>
                  <small>{description}</small>
                </span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent
              className="rp-popover rp-approach-popover"
              align="end"
              aria-label="Choose research approach"
            >
              <div className="rp-popover-heading">
                <h2>Research approach</h2>
                <p>Choose how to answer your research questions.</p>
              </div>
              <Choicebox
                value={p.approach}
                onValueChange={(v) => {
                  if (v !== p.approach) change("approach", v as ResearchProtocol["approach"]);
                }}
                aria-label="Research approach options"
              >
                {options.map((option) => (
                  <ChoiceboxItem
                    key={option.value}
                    value={option.value}
                    title={option.value}
                    description={option.description}
                    onClick={(e) => {
                      if (e.detail > 0) setApproachOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (option.value !== p.approach) change("approach", option.value);
                        setApproachOpen(false);
                      }
                    }}
                  />
                ))}
              </Choicebox>
            </PopoverContent>
          </Popover>
        </div>
        <div className="rp-field">
          <span className="rp-label">Research depth</span>
          <SegmentedControl
            label="Research depth"
            options={(["Quick", "Standard", "Deep"] as const).map((value) => ({
              value,
              label: value,
            }))}
            value={p.depth}
            onValueChange={(v) => {
              if (v !== p.depth) change("depth", v);
            }}
          />
          <p className="rp-helper">{depthDescriptions[p.depth]}</p>
        </div>
        <Combobox
          label="Geography"
          values={p.geography ? [p.geography] : []}
          groups={geographyGroups}
          onValueChange={(v) => change("geography", v[0] || "")}
          icon={<Globe2 size={16} aria-hidden="true" />}
          placeholder="Choose a market or region"
        />
        <DateRangePicker
          value={p}
          onChange={(value) =>
            store.change(item.id, "Protocol: timeframe", (next) => {
              next.protocol.timeframe = value.timeframe;
              next.protocol.startDate = value.startDate;
              next.protocol.endDate = value.endDate;
            })
          }
        />
      </div>
      {!!conflicts.length && (
        <div className="rp-conflicts" role="alert">
          <CircleAlert size={14} aria-hidden="true" />
          <div>
            {conflicts.map((conflict) => (
              <p key={conflict}>{conflict}</p>
            ))}
          </div>
        </div>
      )}
      <div className="rp-advanced">
        <h3>Advanced configuration</h3>
        <Disclosure
          title="Scope & population"
          id="st-protocol-scope"
          attention={!p.population.trim()}
          summary={`${p.population.trim() || "Population not defined"}${p.segments.length ? ` · ${p.segments.length} segments` : ""}`}
        >
          <Combobox
            label="Target population"
            values={p.population ? [p.population] : []}
            groups={populationGroups}
            onValueChange={(v) => change("population", v[0] || "")}
            icon={<Users size={16} aria-hidden="true" />}
            placeholder="Who does this research cover?"
          />
          <Combobox
            label="Customer segments"
            values={p.segments}
            multiple
            groups={segmentGroups}
            onValueChange={(v) => change("segments", v)}
            placeholder="Choose segments"
          />
          <Combobox
            label="Languages"
            values={p.languages}
            multiple
            groups={[
              {
                label: "Languages",
                options: [
                  "English",
                  "Romanian",
                  "French",
                  "German",
                  "Spanish",
                  "Italian",
                  "Portuguese",
                  "Dutch",
                ],
              },
            ]}
            onValueChange={(v) => change("languages", v)}
            placeholder="Choose languages"
          />
          {field("exclusions", "Exclusions", true)}
        </Disclosure>
        <Disclosure
          title="Sources"
          id="st-protocol-sources"
          summary={`${p.sourceTypes.length} source types · ${p.preference || "Preference not defined"}`}
        >
          {tokens("channels", "Source channels")}
          {tokens("sourceTypes", "Preferred source types")}
          <Select
            label="Primary versus secondary"
            value={p.preference}
            options={[
              ...new Set([
                "Primary preferred",
                "Primary only",
                "Primary and secondary",
                ...(p.preference ? [p.preference] : []),
              ]),
            ]}
            onChange={(v) => change("preference", v)}
          />
          {field("freshness", "Source freshness")}
          {tokens("includedDomains", "Included domains")}
          {tokens("excludedDomains", "Excluded domains")}
          {field("permissions", "Access requirements", true)}
        </Disclosure>
        <Disclosure
          title="Methodology"
          summary={`${p.methods.length} ${p.methods.length === 1 ? "method" : "methods"} · ${p.methods[0] || "Methods not defined"}`}
        >
          {tokens("methods", "Research methods")}
          {field("alternatives", "Alternative explanations", true)}
        </Disclosure>
        <Disclosure
          title="Validation"
          summary={validationSummary}
          attention={!p.corroboration.trim() || !p.contradictions.trim()}
        >
          {field("corroboration", "Independent corroboration", true)}
          {field("contradictions", "Contradiction checks", true)}
          {field("quality", "Quality criteria", true)}
          {field("evidenceRequirements", "Evidence requirements", true)}
          {field("uncertainty", "Uncertainty handling", true)}
        </Disclosure>
        <Disclosure
          title="Outputs"
          summary={`${p.outputs.length} deliverables${p.outputs[0] ? ` · ${p.outputs[0]}` : " · Not defined"}`}
        >
          {tokens("outputs", "Research deliverables")}
        </Disclosure>
        <Disclosure
          title="Resources"
          summary={`Up to ${p.sourceLimit} sources${p.timeLimit.trim() ? ` · ${p.timeLimit}` : ""}`}
        >
          <label className="st-field">
            <span>Source limit</span>
            <input
              aria-label="Source limit"
              type="number"
              min={1}
              max={500}
              step={1}
              value={p.sourceLimit}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 1 && n <= 500) change("sourceLimit", n);
              }}
            />
          </label>
          {field("timeLimit", "Requested time limit")}
          {field("costLimit", "Requested cost limit")}
          {field("stopping", "Stopping criteria", true)}
          <p className="rp-helper">
            Time and cost limits are planning requirements. Execution enforcement is unavailable.
          </p>
        </Disclosure>
      </div>
    </aside>
  );
}
