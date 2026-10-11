"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { ArrowRight, FileText, GitBranch, Search, SlidersHorizontal } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ResearchRun } from "@/lib/research-engine/contracts";
import { criticalUnknowns, humanLabel } from "@/lib/research-engine/presentation";
import { useResearchUrl } from "./url-state";
import type { Inspection } from "./briefing";

export default function ResearchCommandMenu({
  run,
  base,
  open,
  onOpenChange,
  inspect,
  preflight,
  settings,
  restoreFocus,
  canConfigure,
  light = false,
}: {
  run?: ResearchRun;
  base: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  inspect: (value: Inspection) => void;
  preflight: () => void;
  settings: () => void;
  restoreFocus: () => void;
  canConfigure: boolean;
  light?: boolean;
}) {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { update } = useResearchUrl();
  const matches = (...values: string[]) =>
    values.join(" ").toLowerCase().includes(query.toLowerCase());
  const perform = (action: () => void) => {
    onOpenChange(false);
    action();
  };
  const sources =
    run?.context.evidence.filter((source) =>
      matches(source.content, source.locator, source.sourceId),
    ) ?? [];
  const opportunities =
    run?.candidates.filter((candidate) =>
      matches(candidate.title, candidate.customer, candidate.profitMechanism),
    ) ?? [];
  const unknowns = run
    ? criticalUnknowns(run).filter((item) => matches(item.question, item.next))
    : [];
  const actions = [
    {
      name: "Review bounds and run research",
      keywords: "start agents allowance budget",
      icon: GitBranch,
      action: preflight,
    },
    {
      name: "Research settings",
      keywords: "models sources horizon configuration",
      icon: SlidersHorizontal,
      action: settings,
    },
    {
      name: "Search evidence and freshness",
      keywords: "records sources confidence",
      icon: Search,
      action: () => run && inspect({ kind: "library", id: "all" }),
    },
    {
      name: "Compare opportunities",
      keywords: "rank hypotheses",
      icon: GitBranch,
      action: () =>
        router.push(
          `${base}/research?tab=opportunities&area=research${run ? `&run=${encodeURIComponent(run.id)}` : ""}`,
        ),
    },
    {
      name: "Market · Customers",
      keywords: "insights customers",
      icon: FileText,
      action: () => router.push(`${base}/research?tab=customers&area=research`),
    },
    {
      name: "Competitor research",
      keywords: "compare competitors signals",
      icon: FileText,
      action: () => router.push(`${base}/research?tab=competitors&area=research`),
    },
  ].filter((action) => matches(action.name, action.keywords));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={`research-design-scope ri-command-dialog${light ? " rd-market-theme" : ""}`}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <DialogHeader className="rd-visually-hidden">
          <DialogTitle>Research command</DialogTitle>
          <DialogDescription>
            Search saved evidence, opportunities, and unknowns. Use the arrow keys to choose a
            result and Enter to inspect it.
          </DialogDescription>
        </DialogHeader>
        <Command label="Search research" shouldFilter={false} loop>
          <div className="ri-command-input">
            <Search size={16} aria-hidden="true" />
            <Command.Input
              aria-label="Search research"
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Search research or choose an action…"
            />
            <kbd>Esc</kbd>
          </div>
          <Command.List>
            <Command.Empty>
              No saved research matches “{query}”. Try a source, customer, or opportunity.
            </Command.Empty>
            {actions.length > 0 && (
              <Command.Group heading="Research actions">
                {actions.map(({ name, icon: Icon, action }) => (
                  <Command.Item
                    key={name}
                    value={name}
                    onSelect={() => perform(action)}
                    disabled={
                      (!run && name.startsWith("Search evidence")) ||
                      (!canConfigure && name === "Research settings")
                    }
                  >
                    <Icon size={14} aria-hidden="true" />
                    <span>{name}</span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {opportunities.length > 0 && (
              <Command.Group heading="Opportunities">
                {opportunities.slice(0, 20).map((candidate) => (
                  <Command.Item
                    key={candidate.id}
                    value={`opportunity-${candidate.id}`}
                    onSelect={() =>
                      perform(() => {
                        update({ focus: candidate.id, expanded: candidate.id });
                        inspect({ kind: "candidate", id: candidate.id });
                      })
                    }
                  >
                    <GitBranch size={14} aria-hidden="true" />
                    <span>
                      {candidate.title}
                      <small>{candidate.customer}</small>
                    </span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {sources.length > 0 && (
              <Command.Group
                heading={`Evidence${sources.length > 40 ? ` · first 40 of ${sources.length} matches` : ""}`}
              >
                {sources.slice(0, 40).map((source) => (
                  <Command.Item
                    key={source.id}
                    value={`evidence-${source.id}`}
                    onSelect={() => perform(() => inspect({ kind: "evidence", id: source.id }))}
                  >
                    <FileText size={14} aria-hidden="true" />
                    <span>
                      {source.locator || source.sourceId}
                      <small>{humanLabel(source.kind)}</small>
                    </span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
            {unknowns.length > 0 && (
              <Command.Group heading="Critical unknowns">
                {unknowns.slice(0, 20).map((item) => (
                  <Command.Item
                    key={item.question}
                    value={`unknown-${item.question}`}
                    onSelect={() => perform(() => inspect({ kind: "unknown", id: item.question }))}
                  >
                    <Search size={14} aria-hidden="true" />
                    <span>
                      {item.question}
                      <small>{item.candidate?.title || "Mission context"}</small>
                    </span>
                    <ArrowRight size={12} aria-hidden="true" />
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
          <footer className="ri-command-footer">
            <span>
              <kbd>↑</kbd>
              <kbd>↓</kbd> select
            </span>
            <span>
              <kbd>Enter</kbd> inspect
            </span>
            <span>Saved mission data</span>
          </footer>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
