import * as React from "react"
import { cn } from "cn"

function Card({
  className,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm" }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(
        "sb:group/card sb:flex sb:flex-col sb:gap-(--card-spacing) sb:overflow-hidden sb:rounded-xl sb:bg-card sb:py-(--card-spacing) sb:text-sm sb:text-card-foreground sb:ring-1 sb:ring-foreground/10 sb:[--card-spacing:--spacing(4)] sb:has-data-[slot=card-footer]:pb-0 sb:has-[>img:first-child]:pt-0 sb:data-[size=sm]:[--card-spacing:--spacing(3)] sb:data-[size=sm]:has-data-[slot=card-footer]:pb-0 sb:*:[img:first-child]:rounded-t-xl sb:*:[img:last-child]:rounded-b-xl",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "sb:group/card-header sb:@container/card-header sb:grid sb:auto-rows-min sb:items-start sb:gap-1 sb:rounded-t-xl sb:px-(--card-spacing) sb:has-data-[slot=card-action]:grid-cols-[1fr_auto] sb:has-data-[slot=card-description]:grid-rows-[auto_auto] sb:[.border-b]:pb-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "sb: sb:text-base sb:leading-snug sb:font-medium sb:group-data-[size=sm]/card:text-sm",
        className
      )}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("sb:text-sm sb:text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "sb:col-start-2 sb:row-span-2 sb:row-start-1 sb:self-start sb:justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("sb:px-(--card-spacing)", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "sb:flex sb:items-center sb:rounded-b-xl sb:border-t sb:bg-muted/50 sb:p-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
