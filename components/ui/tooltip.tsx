"use client"

import * as React from "react"
import { cn } from "cn"
import { Tooltip as TooltipPrimitive } from "radix-ui"

function TooltipProvider({
  delayDuration = 0,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      {...props}
    />
  )
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />
}

function TooltipContent({
  className,
  sideOffset = 0,
  children,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Content>) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        data-slot="tooltip-content"
        sideOffset={sideOffset}
        className={cn(
          "sb:z-50 sb:inline-flex sb:w-fit sb:max-w-xs sb:origin-(--radix-tooltip-content-transform-origin) sb:items-center sb:gap-1.5 sb:rounded-md sb:bg-foreground sb:px-3 sb:py-1.5 sb:text-xs sb:text-background sb:has-data-[slot=kbd]:pr-1.5 sb:data-[side=bottom]:slide-in-from-top-2 sb:data-[side=left]:slide-in-from-right-2 sb:data-[side=right]:slide-in-from-left-2 sb:data-[side=top]:slide-in-from-bottom-2 sb:**:data-[slot=kbd]:relative sb:**:data-[slot=kbd]:isolate sb:**:data-[slot=kbd]:z-50 sb:**:data-[slot=kbd]:rounded-sm sb:data-[state=delayed-open]:animate-in sb:data-[state=delayed-open]:fade-in-0 sb:data-[state=delayed-open]:zoom-in-95 sb:data-open:animate-in sb:data-open:fade-in-0 sb:data-open:zoom-in-95 sb:data-closed:animate-out sb:data-closed:fade-out-0 sb:data-closed:zoom-out-95",
          className
        )}
        {...props}
      >
        {children}
        <TooltipPrimitive.Arrow className="sb:z-50 sb:size-2.5 sb:translate-y-[calc(-50%_-_2px)] sb:rotate-45 sb:rounded-[2px] sb:bg-foreground sb:fill-foreground" />
      </TooltipPrimitive.Content>
    </TooltipPrimitive.Portal>
  )
}

export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger }
