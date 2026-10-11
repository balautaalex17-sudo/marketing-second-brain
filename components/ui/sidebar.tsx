"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";
import { Slot } from "radix-ui";

import { useIsMobile } from "@/hooks/use-mobile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PanelLeftIcon } from "lucide-react";

const SIDEBAR_COOKIE_NAME = "sidebar_state";
const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;
const SIDEBAR_WIDTH = "16rem";
const SIDEBAR_WIDTH_MOBILE = "18rem";
const SIDEBAR_WIDTH_ICON = "3rem";
const SIDEBAR_KEYBOARD_SHORTCUT = "b";

type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }

  return context;
}

function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const [openMobile, setOpenMobile] = React.useState(false);

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const [_open, _setOpen] = React.useState(defaultOpen);
  const open = openProp ?? _open;
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value;
      if (setOpenProp) {
        setOpenProp(openState);
      } else {
        _setOpen(openState);
      }

      // This sets the cookie to keep the sidebar state.
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
    },
    [setOpenProp, open],
  );

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen, setOpenMobile]);

  // Adds a keyboard shortcut to toggle the sidebar.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // This makes it easier to style the sidebar with Tailwind classes.
  const state = open ? "expanded" : "collapsed";

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
      triggerRef,
    }),
    [state, open, setOpen, isMobile, openMobile, setOpenMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        data-slot="sidebar-wrapper"
        style={
          {
            "--sidebar-width": SIDEBAR_WIDTH,
            "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
            ...style,
          } as React.CSSProperties
        }
        className={cn(
          "sb:group/sidebar-wrapper sb:flex sb:min-h-svh sb:w-full sb:has-data-[variant=inset]:bg-sidebar",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

function Sidebar({
  side = "left",
  variant = "sidebar",
  collapsible = "offcanvas",
  className,
  children,
  dir,
  ...props
}: React.ComponentProps<"div"> & {
  side?: "left" | "right";
  variant?: "sidebar" | "floating" | "inset";
  collapsible?: "offcanvas" | "icon" | "none";
}) {
  const { isMobile, state, openMobile, setOpenMobile, triggerRef } = useSidebar();

  if (collapsible === "none") {
    return (
      <div
        data-slot="sidebar"
        className={cn(
          "sb:flex sb:h-full sb:w-(--sidebar-width) sb:flex-col sb:bg-sidebar sb:text-sidebar-foreground",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    );
  }

  if (isMobile) {
    return (
      <Sheet open={openMobile} onOpenChange={setOpenMobile} {...props}>
        <SheetContent
          dir={dir}
          data-sidebar="sidebar"
          data-slot="sidebar"
          data-mobile="true"
          className={cn(
            "sb:w-(--sidebar-width) sb:bg-sidebar sb:p-0 sb:text-sidebar-foreground sb:[&>button]:hidden",
            className,
          )}
          style={
            {
              "--sidebar-width": SIDEBAR_WIDTH_MOBILE,
            } as React.CSSProperties
          }
          side={side}
          onCloseAutoFocus={(event) => {
            if (triggerRef.current?.isConnected) {
              event.preventDefault();
              triggerRef.current.focus();
            }
          }}
        >
          <SheetHeader className="sb:sr-only">
            <SheetTitle>Workspace navigation</SheetTitle>
            <SheetDescription>Choose a workspace destination.</SheetDescription>
          </SheetHeader>
          <div className="sb:flex sb:h-full sb:w-full sb:flex-col">{children}</div>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <div
      className="sb:group sb:peer sb:hidden sb:text-sidebar-foreground sb:md:block"
      data-state={state}
      data-collapsible={state === "collapsed" ? collapsible : ""}
      data-variant={variant}
      data-side={side}
      data-slot="sidebar"
    >
      {/* This is what handles the sidebar gap on desktop */}
      <div
        data-slot="sidebar-gap"
        className={cn(
          "sb:relative sb:w-(--sidebar-width) sb:bg-transparent sb:transition-[width] sb:duration-200 sb:ease-linear",
          "sb:group-data-[collapsible=offcanvas]:w-0",
          "sb:group-data-[side=right]:rotate-180",
          variant === "floating" || variant === "inset"
            ? "sb:group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4)))]"
            : "sb:group-data-[collapsible=icon]:w-(--sidebar-width-icon)",
        )}
      />
      <div
        data-slot="sidebar-container"
        data-side={side}
        className={cn(
          "sb:fixed sb:inset-y-0 sb:z-10 sb:hidden sb:h-svh sb:w-(--sidebar-width) sb:transition-[left,right,width] sb:duration-200 sb:ease-linear sb:data-[side=left]:left-0 sb:data-[side=left]:group-data-[collapsible=offcanvas]:left-[calc(var(--sidebar-width)*-1)] sb:data-[side=right]:right-0 sb:data-[side=right]:group-data-[collapsible=offcanvas]:right-[calc(var(--sidebar-width)*-1)] sb:md:flex",
          // Adjust the padding for floating and inset variants.
          variant === "floating" || variant === "inset"
            ? "sb:p-2 sb:group-data-[collapsible=icon]:w-[calc(var(--sidebar-width-icon)+(--spacing(4))+2px)]"
            : "sb:group-data-[collapsible=icon]:w-(--sidebar-width-icon) sb:group-data-[side=left]:border-r sb:group-data-[side=right]:border-l",
          className,
        )}
        {...props}
      >
        <div
          data-sidebar="sidebar"
          data-slot="sidebar-inner"
          className="sb:flex sb:size-full sb:flex-col sb:bg-sidebar sb:group-data-[variant=floating]:rounded-lg sb:group-data-[variant=floating]:shadow-sm sb:group-data-[variant=floating]:ring-1 sb:group-data-[variant=floating]:ring-sidebar-border"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function SidebarTrigger({ className, onClick, ...props }: React.ComponentProps<typeof Button>) {
  const { toggleSidebar, triggerRef } = useSidebar();

  return (
    <Button
      data-sidebar="trigger"
      ref={triggerRef}
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon-sm"
      className={cn(className)}
      onClick={(event) => {
        triggerRef.current = event.currentTarget;
        onClick?.(event);
        toggleSidebar();
      }}
      {...props}
    >
      <PanelLeftIcon />
      <span className="sb:sr-only">Toggle Sidebar</span>
    </Button>
  );
}

function SidebarRail({ className, ...props }: React.ComponentProps<"button">) {
  const { toggleSidebar } = useSidebar();

  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      aria-label="Toggle Sidebar"
      tabIndex={-1}
      onClick={toggleSidebar}
      title="Toggle Sidebar"
      className={cn(
        "sb:absolute sb:inset-y-0 sb:z-20 sb:hidden sb:w-4 sb:transition-all sb:ease-linear sb:group-data-[side=left]:-right-4 sb:group-data-[side=right]:left-0 sb:after:absolute sb:after:inset-y-0 sb:after:start-1/2 sb:after:w-[2px] sb:hover:after:bg-sidebar-border sb:sm:flex sb:ltr:-translate-x-1/2 sb:rtl:-translate-x-1/2",
        "sb:in-data-[side=left]:cursor-w-resize sb:in-data-[side=right]:cursor-e-resize",
        "sb:[[data-side=left][data-state=collapsed]_&]:cursor-e-resize sb:[[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
        "sb:group-data-[collapsible=offcanvas]:translate-x-0 sb:group-data-[collapsible=offcanvas]:after:left-full sb:hover:group-data-[collapsible=offcanvas]:bg-sidebar",
        "sb:[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
        "sb:[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
        className,
      )}
      {...props}
    />
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn(
        "sb:relative sb:flex sb:w-full sb:flex-1 sb:flex-col sb:bg-background sb:md:peer-data-[variant=inset]:m-2 sb:md:peer-data-[variant=inset]:ml-0 sb:md:peer-data-[variant=inset]:rounded-xl sb:md:peer-data-[variant=inset]:shadow-sm sb:md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-2",
        className,
      )}
      {...props}
    />
  );
}

function SidebarInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <Input
      data-slot="sidebar-input"
      data-sidebar="input"
      className={cn("sb:h-8 sb:w-full sb:bg-background sb:shadow-none", className)}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      data-sidebar="header"
      className={cn("sb:flex sb:flex-col sb:gap-2 sb:p-2", className)}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      data-sidebar="footer"
      className={cn("sb:flex sb:flex-col sb:gap-2 sb:p-2", className)}
      {...props}
    />
  );
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="sidebar-separator"
      data-sidebar="separator"
      className={cn("sb:mx-2 sb:w-auto sb:bg-sidebar-border", className)}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      data-sidebar="content"
      className={cn(
        "sb:no-scrollbar sb:flex sb:min-h-0 sb:flex-1 sb:flex-col sb:gap-0 sb:overflow-auto sb:group-data-[collapsible=icon]:overflow-hidden",
        className,
      )}
      {...props}
    />
  );
}

function SidebarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group"
      data-sidebar="group"
      className={cn("sb:relative sb:flex sb:w-full sb:min-w-0 sb:flex-col sb:p-2", className)}
      {...props}
    />
  );
}

function SidebarGroupLabel({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div";

  return (
    <Comp
      data-slot="sidebar-group-label"
      data-sidebar="group-label"
      className={cn(
        "sb:flex sb:h-8 sb:shrink-0 sb:items-center sb:rounded-md sb:px-2 sb:text-xs sb:font-medium sb:text-sidebar-foreground/70 sb:ring-sidebar-ring sb:outline-hidden sb:transition-[margin,opacity] sb:duration-200 sb:ease-linear sb:group-data-[collapsible=icon]:-mt-8 sb:group-data-[collapsible=icon]:opacity-0 sb:focus-visible:ring-2 sb:[&>svg]:size-4 sb:[&>svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

function SidebarGroupAction({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="sidebar-group-action"
      data-sidebar="group-action"
      className={cn(
        "sb:absolute sb:top-3.5 sb:right-3 sb:flex sb:aspect-square sb:w-5 sb:items-center sb:justify-center sb:rounded-md sb:p-0 sb:text-sidebar-foreground sb:ring-sidebar-ring sb:outline-hidden sb:transition-transform sb:group-data-[collapsible=icon]:hidden sb:after:absolute sb:after:-inset-2 sb:hover:bg-sidebar-accent sb:hover:text-sidebar-accent-foreground sb:focus-visible:ring-2 sb:md:after:hidden sb:[&>svg]:size-4 sb:[&>svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

function SidebarGroupContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-content"
      data-sidebar="group-content"
      className={cn("sb:w-full sb:text-sm", className)}
      {...props}
    />
  );
}

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      data-sidebar="menu"
      className={cn("sb:flex sb:w-full sb:min-w-0 sb:flex-col sb:gap-0", className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn("sb:group/menu-item sb:relative", className)}
      {...props}
    />
  );
}

const sidebarMenuButtonVariants = cva(
  "sb:peer/menu-button sb:group/menu-button sb:flex sb:w-full sb:items-center sb:gap-2 sb:overflow-hidden sb:rounded-md sb:p-2 sb:text-left sb:text-sm sb:ring-sidebar-ring sb:outline-hidden sb:transition-[width,height,padding] sb:group-has-data-[sidebar=menu-action]/menu-item:pr-8 sb:group-data-[collapsible=icon]:size-8! sb:group-data-[collapsible=icon]:p-2! sb:hover:bg-sidebar-accent sb:hover:text-sidebar-accent-foreground sb:focus-visible:ring-2 sb:active:bg-sidebar-accent sb:active:text-sidebar-accent-foreground sb:disabled:pointer-events-none sb:disabled:opacity-50 sb:aria-disabled:pointer-events-none sb:aria-disabled:opacity-50 sb:data-open:hover:bg-sidebar-accent sb:data-open:hover:text-sidebar-accent-foreground sb:data-active:bg-sidebar-accent sb:data-active:font-medium sb:data-active:text-sidebar-accent-foreground sb:[&_svg]:size-4 sb:[&_svg]:shrink-0 sb:[&>span:last-child]:truncate",
  {
    variants: {
      variant: {
        default: "sb:hover:bg-sidebar-accent sb:hover:text-sidebar-accent-foreground",
        outline:
          "sb:bg-background sb:shadow-[0_0_0_1px_var(--sidebar-border)] sb:hover:bg-sidebar-accent sb:hover:text-sidebar-accent-foreground sb:hover:shadow-[0_0_0_1px_var(--sidebar-accent)]",
      },
      size: {
        default: "sb:h-8 sb:text-sm",
        sm: "sb:h-7 sb:text-xs",
        lg: "sb:h-12 sb:text-sm sb:group-data-[collapsible=icon]:p-0!",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function SidebarMenuButton({
  asChild = false,
  isActive = false,
  variant = "default",
  size = "default",
  tooltip,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  isActive?: boolean;
  tooltip?: string | React.ComponentProps<typeof TooltipContent>;
} & VariantProps<typeof sidebarMenuButtonVariants>) {
  const Comp = asChild ? Slot.Root : "button";
  const { isMobile, state } = useSidebar();

  const button = (
    <Comp
      data-slot="sidebar-menu-button"
      data-sidebar="menu-button"
      data-size={size}
      data-active={isActive}
      className={cn(sidebarMenuButtonVariants({ variant, size }), className)}
      {...props}
    />
  );

  if (!tooltip) {
    return button;
  }

  if (typeof tooltip === "string") {
    tooltip = {
      children: tooltip,
    };
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{button}</TooltipTrigger>
      <TooltipContent
        side="right"
        align="center"
        hidden={state !== "collapsed" || isMobile}
        {...tooltip}
      />
    </Tooltip>
  );
}

function SidebarMenuAction({
  className,
  asChild = false,
  showOnHover = false,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  showOnHover?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "button";

  return (
    <Comp
      data-slot="sidebar-menu-action"
      data-sidebar="menu-action"
      className={cn(
        "sb:absolute sb:top-1.5 sb:right-1 sb:flex sb:aspect-square sb:w-5 sb:items-center sb:justify-center sb:rounded-md sb:p-0 sb:text-sidebar-foreground sb:ring-sidebar-ring sb:outline-hidden sb:transition-transform sb:group-data-[collapsible=icon]:hidden sb:peer-hover/menu-button:text-sidebar-accent-foreground sb:peer-data-[size=default]/menu-button:top-1.5 sb:peer-data-[size=lg]/menu-button:top-2.5 sb:peer-data-[size=sm]/menu-button:top-1 sb:after:absolute sb:after:-inset-2 sb:hover:bg-sidebar-accent sb:hover:text-sidebar-accent-foreground sb:focus-visible:ring-2 sb:md:after:hidden sb:[&>svg]:size-4 sb:[&>svg]:shrink-0",
        showOnHover &&
          "sb:group-focus-within/menu-item:opacity-100 sb:group-hover/menu-item:opacity-100 sb:peer-data-active/menu-button:text-sidebar-accent-foreground sb:aria-expanded:opacity-100 sb:md:opacity-0",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenuBadge({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-menu-badge"
      data-sidebar="menu-badge"
      className={cn(
        "sb:pointer-events-none sb:absolute sb:right-1 sb:flex sb:h-5 sb:min-w-5 sb:items-center sb:justify-center sb:rounded-md sb:px-1 sb:text-xs sb:font-medium sb:text-sidebar-foreground sb:tabular-nums sb:select-none sb:group-data-[collapsible=icon]:hidden sb:peer-hover/menu-button:text-sidebar-accent-foreground sb:peer-data-[size=default]/menu-button:top-1.5 sb:peer-data-[size=lg]/menu-button:top-2.5 sb:peer-data-[size=sm]/menu-button:top-1 sb:peer-data-active/menu-button:text-sidebar-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenuSkeleton({
  className,
  showIcon = false,
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean;
}) {
  // Random width between 50 to 90%.
  const [width] = React.useState(() => {
    return `${Math.floor(Math.random() * 40) + 50}%`;
  });

  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn("sb:flex sb:h-8 sb:items-center sb:gap-2 sb:rounded-md sb:px-2", className)}
      {...props}
    >
      {showIcon && (
        <Skeleton className="sb:size-4 sb:rounded-md" data-sidebar="menu-skeleton-icon" />
      )}
      <Skeleton
        className="sb:h-4 sb:max-w-(--skeleton-width) sb:flex-1"
        data-sidebar="menu-skeleton-text"
        style={
          {
            "--skeleton-width": width,
          } as React.CSSProperties
        }
      />
    </div>
  );
}

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      data-sidebar="menu-sub"
      className={cn(
        "sb:mx-3.5 sb:flex sb:min-w-0 sb:translate-x-px sb:flex-col sb:gap-1 sb:border-l sb:border-sidebar-border sb:px-2.5 sb:py-0.5 sb:group-data-[collapsible=icon]:hidden",
        className,
      )}
      {...props}
    />
  );
}

function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      data-sidebar="menu-sub-item"
      className={cn("sb:group/menu-sub-item sb:relative", className)}
      {...props}
    />
  );
}

function SidebarMenuSubButton({
  asChild = false,
  size = "md",
  isActive = false,
  className,
  ...props
}: React.ComponentProps<"a"> & {
  asChild?: boolean;
  size?: "sm" | "md";
  isActive?: boolean;
}) {
  const Comp = asChild ? Slot.Root : "a";

  return (
    <Comp
      data-slot="sidebar-menu-sub-button"
      data-sidebar="menu-sub-button"
      data-size={size}
      data-active={isActive}
      className={cn(
        "sb:flex sb:h-7 sb:min-w-0 sb:-translate-x-px sb:items-center sb:gap-2 sb:overflow-hidden sb:rounded-md sb:px-2 sb:text-sidebar-foreground sb:ring-sidebar-ring sb:outline-hidden sb:group-data-[collapsible=icon]:hidden sb:hover:bg-sidebar-accent sb:hover:text-sidebar-accent-foreground sb:focus-visible:ring-2 sb:active:bg-sidebar-accent sb:active:text-sidebar-accent-foreground sb:disabled:pointer-events-none sb:disabled:opacity-50 sb:aria-disabled:pointer-events-none sb:aria-disabled:opacity-50 sb:data-[size=md]:text-sm sb:data-[size=sm]:text-xs sb:data-active:bg-sidebar-accent sb:data-active:text-sidebar-accent-foreground sb:[&>span:last-child]:truncate sb:[&>svg]:size-4 sb:[&>svg]:shrink-0 sb:[&>svg]:text-sidebar-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarInset,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
};
