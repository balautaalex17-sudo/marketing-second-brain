"use client";
import { cn } from "@/lib/ui-utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { SidebarTrigger, useSidebar } from "@/components/ui/sidebar";

type Place = "sidebar" | "navbar";

export function CustomTrigger({ place }: { place: Place }) {
  const isMobile = useIsMobile();
  const { open, openMobile } = useSidebar();
  const sidebarOpen = isMobile ? openMobile : open;

  return (
    <SidebarTrigger
      className={cn(
        "sb:transition-opacity sb:duration-0 sb:ease-out sb:motion-reduce:transition-none",
        !sidebarOpen && place === "navbar" && "sb:0fill-mode-forwards sb:delay-100 sb:duration-300",
        sidebarOpen && place === "navbar" && "sb:pointer-events-none sb:opacity-0",
        !sidebarOpen && place === "sidebar" && "sb:pointer-events-none sb:opacity-0",
      )}
    />
  );
}
