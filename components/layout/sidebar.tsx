"use client";

import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, LogOut } from "@/lib/icons/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/tailwind-utils/utils";
import { useLogout } from "@/server-states/hooks/use-auth";
import { useUiStore } from "@/server-states/store/ui-store";
import { SidebarNav } from "./sidebar-nav";

/** Desktop sidebar. The mobile equivalent is `MobileNav`. */
export function Sidebar({ className }: { className?: string }) {
  const t = useTranslations("layout.sidebar");
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);
  const logout = useLogout();

  return (
    <div className={cn("flex h-full flex-col border-e border-border/40 bg-background", className)}>
      <div className="flex h-16 items-center gap-2 border-b border-border/40 px-3">
        <div className="h-8 w-8 shrink-0 rounded-md bg-primary" aria-hidden="true" />
        {!collapsed && <span className="truncate font-semibold">{t("navigationLabel")}</span>}

        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          className="ms-auto h-8 w-8 shrink-0"
          aria-label={t(collapsed ? "expandLabel" : "collapseLabel")}
        >
          {/* rtl:rotate-180 flips the chevron for right-to-left locales. */}
          {collapsed ? (
            <ChevronRight className="h-4 w-4 rtl:rotate-180" />
          ) : (
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
          )}
        </Button>
      </div>

      <SidebarNav collapsed={collapsed} />

      <div className="border-t border-border/40 p-2">
        <Button
          variant="ghost"
          onClick={logout}
          title={collapsed ? t("logout") : undefined}
          className={cn(
            "w-full text-muted-foreground hover:text-foreground",
            collapsed ? "justify-center px-0" : "justify-start gap-3"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span className="truncate">{t("logout")}</span>}
        </Button>
      </div>
    </div>
  );
}

export default Sidebar;
