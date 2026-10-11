import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "sb:group/button sb:inline-flex sb:shrink-0 sb:items-center sb:justify-center sb:rounded-lg sb:border sb:border-transparent sb:bg-clip-padding sb:text-sm sb:font-medium sb:whitespace-nowrap sb:transition-all sb:outline-none sb:select-none sb:focus-visible:border-ring sb:focus-visible:ring-3 sb:focus-visible:ring-ring/50 sb:active:not-aria-[haspopup]:translate-y-px sb:disabled:pointer-events-none sb:disabled:opacity-50 sb:aria-invalid:border-destructive sb:aria-invalid:ring-3 sb:aria-invalid:ring-destructive/20 sb:dark:aria-invalid:border-destructive/50 sb:dark:aria-invalid:ring-destructive/40 sb:[&_svg]:pointer-events-none sb:[&_svg]:shrink-0 sb:[&_svg:not([class*=size-])]:size-4",
  {
    variants: {
      variant: {
        default: "sb:bg-primary sb:text-primary-foreground sb:hover:bg-primary/80",
        outline:
          "sb:border-border sb:bg-background sb:hover:bg-muted sb:hover:text-foreground sb:aria-expanded:bg-muted sb:aria-expanded:text-foreground sb:dark:border-input sb:dark:bg-input/30 sb:dark:hover:bg-input/50",
        secondary:
          "sb:bg-secondary sb:text-secondary-foreground sb:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] sb:aria-expanded:bg-secondary sb:aria-expanded:text-secondary-foreground",
        ghost:
          "sb:hover:bg-muted sb:hover:text-foreground sb:aria-expanded:bg-muted sb:aria-expanded:text-foreground sb:dark:hover:bg-muted/50",
        destructive:
          "sb:bg-destructive/10 sb:text-destructive sb:hover:bg-destructive/20 sb:focus-visible:border-destructive/40 sb:focus-visible:ring-destructive/20 sb:dark:bg-destructive/20 sb:dark:hover:bg-destructive/30 sb:dark:focus-visible:ring-destructive/40",
        link: "sb:text-primary sb:underline-offset-4 sb:hover:underline",
      },
      size: {
        default:
          "sb:h-8 sb:gap-1.5 sb:px-2.5 sb:has-data-[icon=inline-end]:pr-2 sb:has-data-[icon=inline-start]:pl-2",
        xs: "sb:h-6 sb:gap-1 sb:rounded-[min(var(--radius-md),10px)] sb:px-2 sb:text-xs sb:in-data-[slot=button-group]:rounded-lg sb:has-data-[icon=inline-end]:pr-1.5 sb:has-data-[icon=inline-start]:pl-1.5 sb:[&_svg:not([class*=size-])]:size-3",
        sm: "sb:h-7 sb:gap-1 sb:rounded-[min(var(--radius-md),12px)] sb:px-2.5 sb:text-[0.8rem] sb:in-data-[slot=button-group]:rounded-lg sb:has-data-[icon=inline-end]:pr-1.5 sb:has-data-[icon=inline-start]:pl-1.5 sb:[&_svg:not([class*=size-])]:size-3.5",
        lg: "sb:h-9 sb:gap-1.5 sb:px-2.5 sb:has-data-[icon=inline-end]:pr-2 sb:has-data-[icon=inline-start]:pl-2",
        icon: "sb:size-8",
        "icon-xs":
          "sb:size-6 sb:rounded-[min(var(--radius-md),10px)] sb:in-data-[slot=button-group]:rounded-lg sb:[&_svg:not([class*=size-])]:size-3",
        "icon-sm":
          "sb:size-7 sb:rounded-[min(var(--radius-md),12px)] sb:in-data-[slot=button-group]:rounded-lg",
        "icon-lg": "sb:size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
