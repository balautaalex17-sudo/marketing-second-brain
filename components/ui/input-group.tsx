"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function InputGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="input-group"
      role="group"
      className={cn(
        "sb:group/input-group sb:relative sb:flex sb:h-8 sb:w-full sb:min-w-0 sb:items-center sb:rounded-lg sb:border sb:border-input sb:transition-colors sb:outline-none sb:in-data-[slot=combobox-content]:focus-within:border-inherit sb:in-data-[slot=combobox-content]:focus-within:ring-0 sb:has-disabled:bg-input/50 sb:has-disabled:opacity-50 sb:has-[[data-slot=input-group-control]:focus-visible]:border-ring sb:has-[[data-slot=input-group-control]:focus-visible]:ring-3 sb:has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 sb:has-[[data-slot][aria-invalid=true]]:border-destructive sb:has-[[data-slot][aria-invalid=true]]:ring-3 sb:has-[[data-slot][aria-invalid=true]]:ring-destructive/20 sb:has-[>[data-align=block-end]]:h-auto sb:has-[>[data-align=block-end]]:flex-col sb:has-[>[data-align=block-start]]:h-auto sb:has-[>[data-align=block-start]]:flex-col sb:has-[>textarea]:h-auto sb:dark:bg-input/30 sb:dark:has-disabled:bg-input/80 sb:dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 sb:has-[>[data-align=block-end]]:[&>input]:pt-3 sb:has-[>[data-align=block-start]]:[&>input]:pb-3 sb:has-[>[data-align=inline-end]]:[&>input]:pr-1.5 sb:has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
        className,
      )}
      {...props}
    />
  );
}

const inputGroupAddonVariants = cva(
  "sb:flex sb:h-auto sb:cursor-text sb:items-center sb:justify-center sb:gap-2 sb:py-1.5 sb:text-sm sb:font-medium sb:text-muted-foreground sb:select-none sb:group-data-[disabled=true]/input-group:opacity-50 sb:[&>kbd]:rounded-[calc(var(--radius)-5px)] sb:[&>svg:not([class*=size-])]:size-4",
  {
    variants: {
      align: {
        "inline-start":
          "sb:order-first sb:pl-2 sb:has-[>button]:ml-[-0.3rem] sb:has-[>kbd]:ml-[-0.15rem]",
        "inline-end":
          "sb:order-last sb:pr-2 sb:has-[>button]:mr-[-0.3rem] sb:has-[>kbd]:mr-[-0.15rem]",
        "block-start":
          "sb:order-first sb:w-full sb:justify-start sb:px-2.5 sb:pt-2 sb:group-has-[>input]/input-group:pt-2 sb:[.border-b]:pb-2",
        "block-end":
          "sb:order-last sb:w-full sb:justify-start sb:px-2.5 sb:pb-2 sb:group-has-[>input]/input-group:pb-2 sb:[.border-t]:pt-2",
      },
    },
    defaultVariants: {
      align: "inline-start",
    },
  },
);

function InputGroupAddon({
  className,
  align = "inline-start",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>) {
  return (
    <div
      role="group"
      data-slot="input-group-addon"
      data-align={align}
      className={cn(inputGroupAddonVariants({ align }), className)}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button")) {
          return;
        }
        e.currentTarget.parentElement?.querySelector("input")?.focus();
      }}
      {...props}
    />
  );
}

const inputGroupButtonVariants = cva("sb:flex sb:items-center sb:gap-2 sb:text-sm sb:shadow-none", {
  variants: {
    size: {
      xs: "sb:h-6 sb:gap-1 sb:rounded-[calc(var(--radius)-3px)] sb:px-1.5 sb:[&>svg:not([class*=size-])]:size-3.5",
      sm: "sb:",
      "icon-xs": "sb:size-6 sb:rounded-[calc(var(--radius)-3px)] sb:p-0 sb:has-[>svg]:p-0",
      "icon-sm": "sb:size-8 sb:p-0 sb:has-[>svg]:p-0",
    },
  },
  defaultVariants: {
    size: "xs",
  },
});

function InputGroupButton({
  className,
  type = "button",
  variant = "ghost",
  size = "xs",
  ...props
}: Omit<React.ComponentProps<typeof Button>, "size"> &
  VariantProps<typeof inputGroupButtonVariants>) {
  return (
    <Button
      type={type}
      data-size={size}
      variant={variant}
      className={cn(inputGroupButtonVariants({ size }), className)}
      {...props}
    />
  );
}

function InputGroupText({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn(
        "sb:flex sb:items-center sb:gap-2 sb:text-sm sb:text-muted-foreground sb:[&_svg]:pointer-events-none sb:[&_svg:not([class*=size-])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

function InputGroupInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <Input
      data-slot="input-group-control"
      className={cn(
        "sb:flex-1 sb:rounded-none sb:border-0 sb:bg-transparent sb:shadow-none sb:ring-0 sb:focus-visible:ring-0 sb:disabled:bg-transparent sb:aria-invalid:ring-0 sb:dark:bg-transparent sb:dark:disabled:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

function InputGroupTextarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <Textarea
      data-slot="input-group-control"
      className={cn(
        "sb:flex-1 sb:resize-none sb:rounded-none sb:border-0 sb:bg-transparent sb:py-2 sb:shadow-none sb:ring-0 sb:focus-visible:ring-0 sb:disabled:bg-transparent sb:aria-invalid:ring-0 sb:dark:bg-transparent sb:dark:disabled:bg-transparent",
        className,
      )}
      {...props}
    />
  );
}

export {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupInput,
  InputGroupTextarea,
};
