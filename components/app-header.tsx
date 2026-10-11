import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { navLinks } from "@/components/app-shared";
import { CustomTrigger } from "@/components/custom-trigger";
import { NavUser } from "@/components/nav-user";
import { HelpCircleIcon, BellIcon } from "lucide-react";

export function AppHeader() {
  const activeItem = navLinks.find((item) => item.isActive);

  return (
    <header className="sb:sticky sb:top-0 sb:z-50 sb:flex sb:h-(--app-header-height) sb:w-full sb:shrink-0 sb:items-center sb:justify-between sb:gap-2 sb:border-b sb:bg-background sb:px-4 sb:md:px-6">
      <div className="sb:flex sb:items-center sb:gap-3">
        <CustomTrigger place="navbar" />
      </div>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbPage>{activeItem?.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>{" "}
      <div className="sb:flex sb:items-center sb:gap-3">
        <Button size="icon-sm" variant="outline">
          <HelpCircleIcon />
        </Button>
        <Button aria-label="Notifications" size="icon-sm" variant="outline">
          <BellIcon />
        </Button>
        <Separator
          className="sb:h-4 sb:data-[orientation=vertical]:self-center"
          orientation="vertical"
        />
        <NavUser />
      </div>
    </header>
  );
}
