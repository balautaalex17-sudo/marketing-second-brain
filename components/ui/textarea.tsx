import * as React from "react";
import { cn } from "cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "sb:flex sb:field-sizing-content sb:min-h-16 sb:w-full sb:rounded-lg sb:border sb:border-input sb:bg-transparent sb:px-2.5 sb:py-2 sb:text-base sb:transition-colors sb:outline-none sb:placeholder:text-muted-foreground sb:focus-visible:border-ring sb:focus-visible:ring-3 sb:focus-visible:ring-ring/50 sb:disabled:cursor-not-allowed sb:disabled:bg-input/50 sb:disabled:opacity-50 sb:aria-invalid:border-destructive sb:aria-invalid:ring-3 sb:aria-invalid:ring-destructive/20 sb:md:text-sm sb:dark:bg-input/30 sb:dark:disabled:bg-input/80 sb:dark:aria-invalid:border-destructive/50 sb:dark:aria-invalid:ring-destructive/40",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
