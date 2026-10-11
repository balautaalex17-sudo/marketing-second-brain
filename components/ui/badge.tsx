import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

const badgeVariants = cva(
  "sb:group/badge sb:inline-flex sb:h-5 sb:w-fit sb:shrink-0 sb:items-center sb:justify-center sb:gap-1 sb:overflow-hidden sb:rounded-4xl sb:border sb:border-transparent sb:px-2 sb:py-0.5 sb:text-xs sb:font-medium sb:whitespace-nowrap sb:transition-all sb:focus-visible:border-ring sb:focus-visible:ring-[3px] sb:focus-visible:ring-ring/50 sb:has-data-[icon=inline-end]:pr-1.5 sb:has-data-[icon=inline-start]:pl-1.5 sb:aria-invalid:border-destructive sb:aria-invalid:ring-destructive/20 sb:dark:aria-invalid:ring-destructive/40 sb:[&>svg]:pointer-events-none sb:[&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "sb:bg-primary sb:text-primary-foreground sb:[a]:hover:bg-primary/80",
        secondary: "sb:bg-secondary sb:text-secondary-foreground sb:[a]:hover:bg-secondary/80",
        destructive:
          "sb:bg-destructive/10 sb:text-destructive sb:focus-visible:ring-destructive/20 sb:dark:bg-destructive/20 sb:dark:focus-visible:ring-destructive/40 sb:[a]:hover:bg-destructive/20",
        outline:
          "sb:border-border sb:text-foreground sb:[a]:hover:bg-muted sb:[a]:hover:text-muted-foreground",
        ghost: "sb:hover:bg-muted sb:hover:text-muted-foreground sb:dark:hover:bg-muted/50",
        link: "sb:text-primary sb:underline-offset-4 sb:hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span";

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
