import { cn } from "cn";

function Kbd({ className, ...props }: React.ComponentProps<"kbd">) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "sb:pointer-events-none sb:inline-flex sb:h-5 sb:w-fit sb:min-w-5 sb:items-center sb:justify-center sb:gap-1 sb:rounded-sm sb:bg-muted sb:px-1 sb:font-sans sb:text-xs sb:font-medium sb:text-muted-foreground sb:select-none sb:in-data-[slot=tooltip-content]:bg-background/20 sb:in-data-[slot=tooltip-content]:text-background sb:dark:in-data-[slot=tooltip-content]:bg-background/10 sb:[&_svg:not([class*=size-])]:size-3",
        className,
      )}
      {...props}
    />
  );
}

function KbdGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <kbd
      data-slot="kbd-group"
      className={cn("sb:inline-flex sb:items-center sb:gap-1", className)}
      {...props}
    />
  );
}

export { Kbd, KbdGroup };
