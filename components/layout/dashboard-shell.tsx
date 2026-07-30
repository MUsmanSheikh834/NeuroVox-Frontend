"use client";

import type { PropsWithChildren } from "react";
import { cn } from "@/lib/tailwind-utils/utils";
import { useUiStore } from "@/server-states/store/ui-store";
import { Sidebar } from "./sidebar";
import { MobileNav } from "./mobile-nav";
import { DashboardHeader } from "./dashboard-header";
import { MAIN_CONTENT_ID } from "./skip-link";

/**
 * Dashboard chrome: sidebar + header + content.
 *
 * Laid out with flexbox rather than fixed positioning and margin maths, so
 * RTL works for free (`border-e`, `ms-*`) and there is no width calculation to
 * keep in sync when the sidebar collapses.
 */
export function DashboardShell({ children }: PropsWithChildren) {
  const collapsed = useUiStore((state) => state.sidebarCollapsed);
  const hasHydrated = useUiStore((state) => state.hasHydrated);
  const mobileNavOpen = useUiStore((state) => state.mobileNavOpen);
  const openMobileNav = useUiStore((state) => state.openMobileNav);
  const closeMobileNav = useUiStore((state) => state.closeMobileNav);

  return (
    <div className="flex min-h-dvh bg-background">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 lg:block",
          collapsed ? "w-16" : "w-64",
          // Skip the animation on first paint, otherwise a persisted collapsed
          // sidebar visibly slides shut as the store rehydrates.
          hasHydrated && "transition-[width] duration-300 ease-in-out"
        )}
      >
        <Sidebar />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader onMenuClick={openMobileNav} />
        <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 p-4 focus:outline-none lg:p-6">
          {children}
        </main>
      </div>

      <MobileNav
        open={mobileNavOpen}
        onOpenChange={(open) => (open ? openMobileNav() : closeMobileNav())}
      />
    </div>
  );
}

export default DashboardShell;
