"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Tabs as TabsPrimitive } from "radix-ui";

function Tabs({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      data-orientation={orientation}
      className={cn(
        "sb:group/tabs sb:flex sb:gap-2 sb:data-[orientation=horizontal]:flex-col",
        className,
      )}
      {...props}
    />
  );
}

const tabsListVariants = cva(
  "sb:group/tabs-list sb:inline-flex sb:w-fit sb:items-center sb:justify-center sb:rounded-lg sb:p-[3px] sb:text-muted-foreground sb:group-data-[orientation=horizontal]/tabs:h-8 sb:group-data-[orientation=vertical]/tabs:h-fit sb:group-data-[orientation=vertical]/tabs:flex-col sb:data-[variant=line]:rounded-none",
  {
    variants: {
      variant: {
        default: "sb:bg-muted",
        line: "sb:gap-1 sb:bg-transparent",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function TabsList({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      data-variant={variant}
      className={cn(tabsListVariants({ variant }), className)}
      {...props}
    />
  );
}

function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "sb:relative sb:inline-flex sb:h-[calc(100%-1px)] sb:flex-1 sb:items-center sb:justify-center sb:gap-1.5 sb:rounded-md sb:border sb:border-transparent sb:px-1.5 sb:py-0.5 sb:text-sm sb:font-medium sb:whitespace-nowrap sb:text-foreground/60 sb:transition-all sb:group-data-[orientation=vertical]/tabs:w-full sb:group-data-[orientation=vertical]/tabs:justify-start sb:hover:text-foreground sb:focus-visible:border-ring sb:focus-visible:ring-[3px] sb:focus-visible:ring-ring/50 sb:focus-visible:outline-1 sb:focus-visible:outline-ring sb:disabled:pointer-events-none sb:disabled:opacity-50 sb:has-data-[icon=inline-end]:pr-1 sb:has-data-[icon=inline-start]:pl-1 sb:dark:text-muted-foreground sb:dark:hover:text-foreground sb:group-data-[variant=default]/tabs-list:data-[state=active]:shadow-sm sb:group-data-[variant=line]/tabs-list:data-[state=active]:shadow-none sb:[&_svg]:pointer-events-none sb:[&_svg]:shrink-0 sb:[&_svg:not([class*=size-])]:size-4",
        "sb:group-data-[variant=line]/tabs-list:bg-transparent sb:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent sb:dark:group-data-[variant=line]/tabs-list:data-[state=active]:border-transparent sb:dark:group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent",
        "sb:data-[state=active]:bg-background sb:data-[state=active]:text-foreground sb:dark:data-[state=active]:border-input sb:dark:data-[state=active]:bg-input/30 sb:dark:data-[state=active]:text-foreground",
        "sb:after:absolute sb:after:bg-foreground sb:after:opacity-0 sb:after:transition-opacity sb:group-data-[orientation=horizontal]/tabs:after:inset-x-0 sb:group-data-[orientation=horizontal]/tabs:after:bottom-[-5px] sb:group-data-[orientation=horizontal]/tabs:after:h-0.5 sb:group-data-[orientation=vertical]/tabs:after:inset-y-0 sb:group-data-[orientation=vertical]/tabs:after:-right-1 sb:group-data-[orientation=vertical]/tabs:after:w-0.5 sb:group-data-[variant=line]/tabs-list:data-[state=active]:after:opacity-100",
        className,
      )}
      {...props}
    />
  );
}

function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("sb:flex-1 sb:text-sm sb:outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
