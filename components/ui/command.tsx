"use client";

import { Command as Primitive } from "cmdk";
import { Search } from "lucide-react";
import { cn } from "cn";
import type { ComponentProps } from "react";

// Adapted from shadcn/ui Command. Search and roving focus belong to cmdk.
function Command({ className, ...props }: ComponentProps<typeof Primitive>) {
  return (
    <Primitive
      data-slot="command"
      className={cn("sb:flex sb:min-w-0 sb:flex-col", className)}
      {...props}
    />
  );
}
function CommandInput({ className, ...props }: ComponentProps<typeof Primitive.Input>) {
  return (
    <div
      data-slot="command-input-wrapper"
      className="sb:flex sb:items-center sb:gap-2 sb:border-b sb:px-3"
    >
      <Search size={15} aria-hidden="true" />
      <Primitive.Input
        data-slot="command-input"
        className={cn(
          "sb:h-11 sb:w-full sb:min-w-0 sb:border-0 sb:bg-transparent sb:text-sm sb:outline-none",
          className,
        )}
        {...props}
      />
    </div>
  );
}
function CommandList({ className, ...props }: ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List
      data-slot="command-list"
      className={cn("sb:max-h-80 sb:overflow-y-auto sb:overflow-x-hidden", className)}
      {...props}
    />
  );
}
function CommandEmpty(props: ComponentProps<typeof Primitive.Empty>) {
  return <Primitive.Empty data-slot="command-empty" {...props} />;
}
function CommandGroup(props: ComponentProps<typeof Primitive.Group>) {
  return <Primitive.Group data-slot="command-group" {...props} />;
}
function CommandItem(props: ComponentProps<typeof Primitive.Item>) {
  return <Primitive.Item data-slot="command-item" {...props} />;
}
function CommandSeparator(props: ComponentProps<typeof Primitive.Separator>) {
  return <Primitive.Separator data-slot="command-separator" {...props} />;
}
export {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
};
