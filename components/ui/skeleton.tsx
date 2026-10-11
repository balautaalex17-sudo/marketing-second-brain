import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("sb:animate-pulse sb:rounded-md sb:bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
