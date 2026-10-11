"use client";

import { cn } from "@/lib/ui-utils";
import { LogoIcon } from "@/components/logo";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { AppSearch } from "@/components/app-search";
import { navGroups } from "@/components/app-shared";
import { CustomTrigger } from "@/components/custom-trigger";
import { LatestChange } from "@/components/latest-change";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { SettingsIcon } from "lucide-react";

export function AppSidebar() {
  return (
    <Sidebar
      className={cn(
        "sb:*:data-[slot=sidebar-inner]:bg-background",
        "sb:transition-[left,right,top,width] sb:group-data-[collapsible=offcanvas]:top-[calc(var(--app-header-height)*0.5)]",
      )}
      collapsible="offcanvas"
      variant="sidebar"
    >
      <SidebarHeader className="sb:h-(--app-header-height,3rem) sb:flex-row sb:items-center sb:justify-between">
        <Button asChild variant="ghost">
          <a href="#link">
            <LogoIcon />
            <span className="sb:font-medium">Efferd</span>
          </a>
        </Button>
        <CustomTrigger place="sidebar" />
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <AppSearch />
        </SidebarGroup>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel className="sb:group-data-[collapsible=icon]:pointer-events-none">
              {group.label}
            </SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={item.isActive} tooltip={item.title}>
                    <a href={item.path}>
                      {item.icon}
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="sb:px-4">
        <LatestChange />
        <div className="sb:flex sb:items-center sb:pt-4 sb:pb-2">
          <ThemeSwitcher />
          <Button asChild className="sb:text-muted-foreground" size="icon-sm" variant="ghost">
            <a aria-label="Settings" href="#">
              <SettingsIcon />
            </a>
          </Button>
        </div>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
