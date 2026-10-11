"use client";

import { Popover as Primitive } from "radix-ui";
import { cn } from "cn";
import type { ComponentProps } from "react";

// shadcn/ui composition, using the project's installed Radix package and sb prefix.
function Popover(props: ComponentProps<typeof Primitive.Root>) {
  return <Primitive.Root {...props} />;
}
function PopoverTrigger(props: ComponentProps<typeof Primitive.Trigger>) {
  return <Primitive.Trigger data-slot="popover-trigger" {...props} />;
}
function PopoverContent({
  className,
  align = "start",
  sideOffset = 8,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        data-slot="popover-content"
        align={align}
        sideOffset={sideOffset}
        collisionPadding={12}
        className={cn(
          "sb:z-50 sb:w-80 sb:rounded-xl sb:bg-popover sb:p-4 sb:text-popover-foreground sb:shadow-md sb:outline-none",
          className,
        )}
        {...props}
      />
    </Primitive.Portal>
  );
}
const PopoverClose = Primitive.Close;
export { Popover, PopoverTrigger, PopoverContent, PopoverClose };
