"use client";

import { Ban, Check, LoaderCircle } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RESEARCH_STATUS_TONES, type ResearchStatusState } from "@/lib/research-studio/status";
import "./research-status.css";

export function ResearchStatus({
  state,
  label = state,
  variant = "neutral",
  compact = false,
  marker = false,
  description,
  focusable = true,
  pending = false,
  announce = false,
  className = "",
}: {
  state: ResearchStatusState;
  label?: string;
  variant?: "neutral" | "emphasized";
  compact?: boolean;
  marker?: boolean;
  description?: string;
  focusable?: boolean;
  pending?: boolean;
  announce?: boolean;
  className?: string;
}) {
  const tone = RESEARCH_STATUS_TONES[state];
  const content = (
    <span
      className={`rs-status ${className}`}
      data-state={state}
      data-tone={tone}
      data-variant={variant}
      data-compact={compact || undefined}
      role={announce ? "status" : undefined}
      aria-busy={pending || undefined}
      tabIndex={description && focusable ? 0 : undefined}
    >
      {pending ? (
        <LoaderCircle className="rs-spinner" size={13} aria-hidden="true" />
      ) : marker ? (
        tone === "success" ? (
          <Check size={13} aria-hidden="true" />
        ) : tone === "danger" ? (
          <Ban size={12} aria-hidden="true" />
        ) : (
          <span className="rs-marker" aria-hidden="true" />
        )
      ) : null}
      <span className="rs-status-label">{label}</span>
    </span>
  );
  return description ? (
    <TooltipProvider delayDuration={350}>
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent className="rs-tooltip" sideOffset={6} collisionPadding={16}>
          {description}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  ) : (
    content
  );
}
