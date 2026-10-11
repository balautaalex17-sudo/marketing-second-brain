"use client";

import { cn } from "@/lib/ui-utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Delta, DeltaIcon, DeltaValue } from "@/components/delta";
import { StatusIndicator } from "@/components/indicator";
import {
  ShareBarList,
  ShareBarListContent,
  ShareBarListFill,
  ShareBarListItem,
  ShareBarListLabel,
  ShareBarListValue,
} from "@/components/share-bar-list";

const devices = [
  { label: "Mobile", share: 65 },
  { label: "Desktop", share: 33 },
  { label: "Tablet", share: 2 },
] as const;

export function OnlineNow() {
  return (
    <Card className="sb:gap-0 sb:pb-0 sb:md:col-span-2 sb:lg:col-span-1 sb:dark:bg-transparent">
      <CardHeader className="sb:flex sb:flex-row sb:items-start sb:justify-between sb:gap-3 sb:border-b">
        <div className="sb:flex sb:min-w-0 sb:flex-col sb:gap-0">
          <CardTitle className="sb:font-mono sb:text-2xl sb:tabular-nums">94</CardTitle>
          <CardDescription>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  className={cn(
                    "sb:cursor-help sb:px-1 sb:py-px sb:font-normal sb:text-muted-foreground",
                    "sb:hover:underline-0",
                  )}
                  type="button"
                  variant="link"
                >
                  <StatusIndicator />
                  <span>visitors online</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">In the last 5 minutes.</TooltipContent>
            </Tooltip>
          </CardDescription>
        </div>
        <Delta value={14.8} variant="badge">
          <DeltaIcon variant="trend" />
          <DeltaValue suffix="%" />
        </Delta>
      </CardHeader>
      <CardContent className={cn("sb:relative sb:flex sb:h-full sb:items-center sb:px-0 sb:py-2")}>
        <ShareBarList>
          {devices.map((d) => (
            <ShareBarListItem key={d.label} value={d.share}>
              <ShareBarListContent>
                <ShareBarListLabel>{d.label}</ShareBarListLabel>
                <ShareBarListValue>{d.share}%</ShareBarListValue>
              </ShareBarListContent>
              <ShareBarListFill data-online-bar />
            </ShareBarListItem>
          ))}
        </ShareBarList>
      </CardContent>
    </Card>
  );
}
