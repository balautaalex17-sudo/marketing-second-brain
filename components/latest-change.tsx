"use client";

import { cn } from "@/lib/ui-utils";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { XIcon } from "lucide-react";

const latestChange = {
  title: "Real-time funnels",
  description: "Build and analyze conversion funnels with live event streaming in real-time.",
  url: "#",
} as const;

export function LatestChange() {
  const [isOpen, setIsOpen] = useState(true);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className={cn(
        "sb:rounded-lg sb:group/latest-change sb:z-20 sb:size-full sb:justify-center sb:border sb:bg-background",
      )}
    >
      <div className="sb:relative sb:flex sb:size-full sb:flex-col sb:gap-1.5 sb:overflow-hidden sb:px-3 sb:pt-4 sb:pb-1">
        <p className="sb:font-medium sb:text-xs">{latestChange.title}</p>
        <span className="sb:text-[10px] sb:text-muted-foreground">{latestChange.description}</span>
        <Button
          asChild
          className="sb:w-max sb:px-0 sb:font-light sb:text-xs"
          size="sm"
          variant="link"
        >
          <a href={latestChange.url}>Read more</a>
        </Button>
        <Button
          className="sb:absolute sb:top-2 sb:right-2 sb:z-10 sb:size-6 sb:rounded-full sb:opacity-0 sb:transition-opacity sb:group-hover/latest-change:opacity-100"
          onClick={() => setIsOpen(false)}
          size="icon-sm"
          variant="secondary"
        >
          <XIcon className="sb:size-3.5 sb:text-muted-foreground" />
        </Button>
      </div>
    </div>
  );
}
