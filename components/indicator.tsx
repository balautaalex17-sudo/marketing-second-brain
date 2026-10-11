import { cn } from "@/lib/ui-utils";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

const statusIndicatorVariants = cva(
  [
    "sb:relative sb:flex sb:size-2 sb:shrink-0 sb:items-center sb:justify-center sb:rounded-full",
    "sb:*:rounded-full sb:*:bg-current",
    "sb:[&_[data-slot=indicator-dot]]:size-[75%]",
    "sb:[&_[data-slot=indicator-ping]]:absolute sb:[&_[data-slot=indicator-ping]]:size-full",
  ],
  {
    variants: {
      color: {
        emerald: "sb:text-emerald-500",
        rose: "sb:text-rose-500",
        amber: "sb:text-amber-500",
        sky: "sb:text-sky-500",
      },
      pulse: {
        true: "sb:[&_[data-slot=indicator-ping]]:animate-ping sb:motion-reduce:[&_[data-slot=indicator-ping]]:hidden",
        false: "sb:[&_[data-slot=indicator-ping]]:hidden",
      },
    },
    defaultVariants: {
      color: "emerald",
      pulse: true,
    },
  },
);

export type StatusIndicatorProps = ComponentProps<"span"> &
  VariantProps<typeof statusIndicatorVariants>;

export function StatusIndicator({ className, color, pulse, ...props }: StatusIndicatorProps) {
  return (
    <span className={cn(statusIndicatorVariants({ color, pulse }), className)} {...props}>
      <span aria-hidden data-slot="indicator-ping" />
      <span aria-hidden data-slot="indicator-dot" />
    </span>
  );
}
