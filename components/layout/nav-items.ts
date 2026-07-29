import { BarChartIcon } from "@/lib/icons/icons";
import type { Pathnames } from "@/i18n/routing";

/**
 * Dashboard sidebar navigation.
 *
 * `labelKey` is resolved against the `navigation.main` message namespace, so
 * adding an item means adding one entry here and one key per locale — the
 * label text never lives in this file.
 */
export interface NavItem {
  /** Constrained to routes declared in `i18n/routing.ts`, so typos fail to compile. */
  href: Pathnames;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const DASHBOARD_NAV: NavItem[] = [
  { href: "/dashboard", labelKey: "dashboard", icon: BarChartIcon },
  // Add your routes here, e.g.:
  // { href: "/settings", labelKey: "settings", icon: SettingsIcon },
];
