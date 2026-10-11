"use client";

import { useId, type ComponentProps } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronUp, LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { RESEARCH_STATUS_TONES, type ResearchStatusState } from "@/lib/research-studio/status";
import { ResearchStatus } from "./research-status";

export function ResearchAttentionAction({
  summary,
  count,
  description,
  action,
  state = "Needs input",
  statusLabel = state,
  variant = "surface",
  selected = false,
  pending = false,
  pendingLabel = "Resolving…",
  preview,
  className = "",
  disabled,
  ...props
}: Omit<ComponentProps<typeof Button>, "children" | "variant" | "asChild"> & {
  summary: string;
  count?: number;
  description?: string;
  action: string;
  state?: ResearchStatusState;
  statusLabel?: string;
  variant?: "surface" | "row";
  selected?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  preview?: string;
}) {
  const detailId = useId();
  const reduced = useReducedMotion();
  const name = `${count === undefined ? "" : `${count} `}${summary}`;
  const expanded = props["aria-expanded"] === true;
  const content = (
    <Button
      {...props}
      type="button"
      variant="ghost"
      className={`rs-attention ${className}`}
      data-tone={RESEARCH_STATUS_TONES[state]}
      data-variant={variant}
      data-selected={selected || undefined}
      aria-label={props["aria-label"] || `${name}. ${action}`}
      aria-describedby={
        [props["aria-describedby"], description ? detailId : ""].filter(Boolean).join(" ") ||
        undefined
      }
      aria-busy={pending || undefined}
      disabled={disabled || pending}
    >
      <span className="rs-attention-copy">
        <span className="rs-attention-summary">
          {count !== undefined && <span className="rs-attention-count">{count}</span>}
          <span>{summary}</span>
        </span>
        {(description || expanded) && (
          <span className="rs-attention-detail" id={detailId}>
            {description}
            {expanded && (
              <>
                {description && " · "}
                <ResearchStatus state={state} label={statusLabel} variant="emphasized" compact />
              </>
            )}
          </span>
        )}
      </span>
      <span className="rs-attention-trailing">
        {!expanded && (
          <ResearchStatus state={state} label={statusLabel} variant="emphasized" compact />
        )}
        <motion.span
          className="rs-attention-cta"
          key={`${pending}:${action}`}
          initial={false}
          animate={{ opacity: 1 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
        >
          {pending && <LoaderCircle className="rs-spinner" size={13} aria-hidden="true" />}
          {expanded ? (
            <>
              <ChevronUp size={16} aria-hidden="true" />
              <span className="st-sr-only">{action}</span>
            </>
          ) : pending ? (
            pendingLabel
          ) : (
            action
          )}
        </motion.span>
      </span>
    </Button>
  );
  return (
    <TooltipProvider delayDuration={450}>
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        {preview && !pending && (
          <TooltipContent
            className="rs-tooltip"
            side="top"
            align="start"
            sideOffset={8}
            collisionPadding={16}
          >
            {preview}
          </TooltipContent>
        )}
      </Tooltip>
    </TooltipProvider>
  );
}
