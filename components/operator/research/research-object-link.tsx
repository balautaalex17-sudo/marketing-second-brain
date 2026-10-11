"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { ArrowUpRight, ChevronRight, FileText, GitBranch, Search } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import "./research-object-link.css";

const objects = {
  source: { name: "Source", icon: FileText },
  investigation: { name: "Investigation", icon: Search },
  branch: { name: "Research branch", icon: GitBranch },
};

export type ResearchObjectLinkProps = Omit<
  ComponentProps<typeof Link>,
  "type" | "children" | "href"
> & {
  type: keyof typeof objects;
  label: string;
  href: string;
  description?: string;
  variant: "compact" | "preview";
  disabled?: boolean;
};

/** Object navigation with a real URL, including when the caller handles it in place. */
export function ResearchObjectLink({
  type,
  label,
  href,
  description,
  variant,
  disabled = false,
  className,
  target,
  rel,
  ...linkProps
}: ResearchObjectLinkProps) {
  const object = objects[type];
  const Icon = object.icon;
  const external = /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href) || target === "_blank";
  const Arrow = external ? ArrowUpRight : ChevronRight;
  const classes = ["research-object-link", className].filter(Boolean).join(" ");
  const content = (
    <>
      <Icon className="research-object-link__icon" size={16} strokeWidth={1.7} aria-hidden="true" />
      <span className="research-object-link__body">
        <span className="research-object-link__heading">
          <span className="research-object-link__name">{label}</span>
          {variant === "preview" && (
            <span className="research-object-link__type">{object.name}</span>
          )}
        </span>
        {variant === "preview" && description && (
          <span className="research-object-link__description">{description}</span>
        )}
      </span>
      <Arrow className="research-object-link__arrow" size={15} aria-hidden="true" />
      {target === "_blank" && (
        <span className="research-object-link__sr"> (opens in a new tab)</span>
      )}
    </>
  );

  if (disabled)
    return (
      <span
        className={classes}
        data-variant={variant}
        data-object-type={type}
        role="link"
        aria-disabled="true"
        aria-label={linkProps["aria-label"]}
      >
        {content}
      </span>
    );

  const link = (
    <Link
      {...linkProps}
      href={href}
      className={classes}
      data-variant={variant}
      data-object-type={type}
      data-external={external || undefined}
      target={target}
      rel={rel || (target === "_blank" ? "noopener noreferrer" : undefined)}
      scroll={linkProps.scroll ?? false}
      prefetch={linkProps.prefetch ?? false}
    >
      {content}
    </Link>
  );

  if (variant !== "compact" || !description) return link;

  return (
    <TooltipProvider delayDuration={400}>
      <Tooltip>
        <TooltipTrigger asChild>{link}</TooltipTrigger>
        <TooltipContent className="research-object-hint" side="bottom" align="start" sideOffset={8}>
          <span className="research-object-hint__type">
            <Icon size={14} strokeWidth={1.7} aria-hidden="true" />
            {object.name}
            {external ? " · Opens in a new view" : ""}
          </span>
          <span className="research-object-hint__label">{label}</span>
          <span className="research-object-hint__description">{description}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
