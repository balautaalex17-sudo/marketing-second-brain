import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "sb:h-8 sb:w-full sb:min-w-0 sb:rounded-lg sb:border sb:border-input sb:bg-transparent sb:px-2.5 sb:py-1 sb:text-base sb:transition-colors sb:outline-none sb:file:inline-flex sb:file:h-6 sb:file:border-0 sb:file:bg-transparent sb:file:text-sm sb:file:font-medium sb:file:text-foreground sb:placeholder:text-muted-foreground sb:focus-visible:border-ring sb:focus-visible:ring-3 sb:focus-visible:ring-ring/50 sb:disabled:pointer-events-none sb:disabled:cursor-not-allowed sb:disabled:bg-input/50 sb:disabled:opacity-50 sb:aria-invalid:border-destructive sb:aria-invalid:ring-3 sb:aria-invalid:ring-destructive/20 sb:md:text-sm sb:dark:bg-input/30 sb:dark:disabled:bg-input/80 sb:dark:aria-invalid:border-destructive/50 sb:dark:aria-invalid:ring-destructive/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
