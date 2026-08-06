"use client";

import { useTranslations } from "next-intl";
import { Menu, Search } from "@/lib/icons/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/tailwind-utils/utils";
import { HEADER_HEIGHT } from "./types/layout";

interface DashboardHeaderProps {
  className?: string;
  /** Supplied by the dashboard shell to open the mobile nav drawer. */
  onMenuClick?: () => void;
}

/**
 * Dashboard header: nav toggle + search, and nothing else.
 *
 * Separate from `SiteHeader` rather than a variant prop on it, because the two
 * headers share no content — the marketing header is a brand bar with sign-in
 * buttons, this one is a work surface. A `variant` that swapped every child
 * would be two components wearing one name.
 *
 * The menu button is mobile-only: on desktop the sidebar carries its own
 * collapse control, so a second toggle up here would be a duplicate.
 */
export function DashboardHeader({ className, onMenuClick }: DashboardHeaderProps) {
  const t = useTranslations("layout.header");

  return (
    <header
      className={cn(
        "sticky top-0 z-30 w-full border-b border-border/40",
        "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        HEADER_HEIGHT,
        className
      )}
    >
      <div className="flex h-full items-center gap-3 px-4 lg:px-6">
        {onMenuClick && (
          <Button
            variant="ghost"
            size="icon"
            onClick={onMenuClick}
            className="shrink-0 lg:hidden"
            aria-label={t("toggleMobileNavLabel")}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </Button>
        )}

        {/* Presentational until there is something to search — the repo has no
            search endpoint yet. Wire it to a query hook when one exists rather
            than adding client-side filtering here. */}
        <div className="relative w-full max-w-md">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            className="ps-9"
          />
        </div>
      </div>
    </header>
  );
}

export default DashboardHeader;
