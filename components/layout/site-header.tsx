"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { Menu } from "@/lib/icons/icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/tailwind-utils/utils";
import { ThemeToggle } from "./theme-toggle";
import { UserProfile } from "./user-profile";
import { LanguageSwitcher } from "./language-switcher";
import { AuthButtons } from "./auth-buttons";
import { useAuth } from "@/server-states/hooks/use-auth";
import { HEADER_HEIGHT } from "./types/layout";

interface SiteHeaderProps {
  className?: string;
  /** Supplied by the dashboard shell to open the mobile nav drawer. */
  onMenuClick?: () => void;
}

export function SiteHeader({ className, onMenuClick }: SiteHeaderProps) {
  const t = useTranslations("layout.header");
  const { isAuthenticated, isLoading } = useAuth();

  return (
    <header
      className={cn(
        "sticky top-0 z-30 w-full border-b border-border/40",
        "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
        HEADER_HEIGHT,
        className
      )}
    >
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-4 lg:px-6">
        <div className="flex items-center gap-2">
          {onMenuClick && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onMenuClick}
              className="lg:hidden"
              aria-label={t("toggleMobileNavLabel")}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
          )}

          <Link
            href="/"
            className="flex items-center gap-2 text-lg font-semibold transition-opacity hover:opacity-80"
          >
            <span className="h-7 w-7 rounded-md bg-primary" aria-hidden="true" />
            <span className="truncate">{t("logoText")}</span>
          </Link>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
          {/* Reserve the slot while hydrating so the header doesn't jump. */}
          {isLoading ? (
            <div className="h-9 w-24 animate-pulse rounded-md bg-muted" />
          ) : isAuthenticated ? (
            <UserProfile />
          ) : (
            <AuthButtons variant="compact" />
          )}
        </div>
      </div>
    </header>
  );
}

export default SiteHeader;
