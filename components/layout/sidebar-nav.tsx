"use client";

import { usePathname } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/tailwind-utils/utils";
import { DASHBOARD_NAV } from "./nav-items";

interface SidebarNavProps {
  /** Icons only, labels hidden. */
  collapsed?: boolean;
  /** Called after a link is followed — used to close the mobile drawer. */
  onNavigate?: () => void;
}

/** The link list shared by the desktop sidebar and the mobile drawer. */
export function SidebarNav({ collapsed = false, onNavigate }: SidebarNavProps) {
  const t = useTranslations("navigation.main");
  const a11y = useTranslations("layout.a11y");
  const pathname = usePathname();

  return (
    // Labelled because the desktop sidebar and the mobile drawer both render a
    // <nav>; without names a screen reader lists two identical landmarks.
    <nav aria-label={a11y("sidebarNav")} className="flex-1 space-y-1 overflow-y-auto p-2">
      {DASHBOARD_NAV.map(({ href, labelKey, icon: Icon }) => {
        // Strip the locale prefix before comparing so /en/dashboard matches.
        const isActive = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") === href;
        const label = t(labelKey);

        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            title={collapsed ? label : undefined}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center rounded-lg text-sm font-medium transition-colors",
              "hover:bg-accent hover:text-accent-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:text-foreground",
              collapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
