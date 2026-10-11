"use client"

import * as React from "react"
import { cn } from "cn"
import { Separator as SeparatorPrimitive } from "radix-ui"

function Separator({
  className,
  orientation = "horizontal",
  decorative = true,
  ...props
}: React.ComponentProps<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      data-slot="separator"
      decorative={decorative}
      orientation={orientation}
      className={cn(
        "sb:shrink-0 sb:bg-border sb:data-horizontal:h-px sb:data-horizontal:w-full sb:data-vertical:w-px sb:data-vertical:self-stretch",
        className
      )}
      {...props}
    />
  )
}

export { Separator }
