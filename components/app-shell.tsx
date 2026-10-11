import { cn } from "@/lib/ui-utils";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppHeader } from "@/components/app-header";
import { AppSidebar } from "@/components/app-sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider
      className={cn("sb:[--app-wrapper-max-width:80rem]", "sb:[--app-header-height:3rem]")}
    >
      <AppSidebar />
      <SidebarInset className="sb:bg-muted sb:dark:bg-background">
        <AppHeader />
        <div
          className={cn(
            "sb:flex sb:flex-1 sb:flex-col sb:p-4 sb:md:p-6",
            "sb:mx-auto sb:w-full sb:max-w-(--app-wrapper-max-width)",
          )}
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
