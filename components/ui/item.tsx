import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// shadcn/ui Item (MIT), adapted to the application's Tailwind prefix.
const itemVariants = cva("sb:flex sb:items-center sb:rounded-md sb:text-sm sb:transition-colors", {
  variants: {
    variant: {
      default: "sb:bg-transparent",
      outline: "sb:border sb:border-border",
      muted: "sb:bg-muted/50",
    },
    size: { default: "sb:gap-4 sb:p-4", sm: "sb:gap-2.5 sb:px-4 sb:py-3" },
  },
  defaultVariants: { variant: "default", size: "default" },
});
export function ItemGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="list"
      data-slot="item-group"
      className={cn("sb:flex sb:flex-col", className)}
      {...props}
    />
  );
}
export function Item({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof itemVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      data-slot="item"
      data-size={size}
      className={cn(itemVariants({ variant, size }), className)}
      {...props}
    />
  );
}
export function ItemContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-content"
      className={cn("sb:flex sb:min-w-0 sb:flex-1 sb:flex-col sb:gap-1", className)}
      {...props}
    />
  );
}
export function ItemTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="item-title" className={cn("sb:text-sm sb:font-medium", className)} {...props} />
  );
}
export function ItemDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="item-description"
      className={cn("sb:text-sm sb:text-muted-foreground", className)}
      {...props}
    />
  );
}
export function ItemActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="item-actions"
      className={cn("sb:flex sb:items-center sb:gap-2", className)}
      {...props}
    />
  );
}
