/**
 * Layout primitives.
 *
 * Which shell a page gets is decided by its route group, not by runtime state:
 *   app/[locale]/(marketing)/  → header + footer
 *   app/[locale]/(dashboard)/  → sidebar + header
 *   app/[locale]/(auth)/       → centred card
 *
 * Only the interactive bits (sidebar collapse, mobile drawer) live in client
 * state — see `server-states/store/ui-store.ts`.
 */

export interface NavigationItem {
  title: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export const SIDEBAR_WIDTH = "16rem";
export const SIDEBAR_COLLAPSED_WIDTH = "4rem";
export const HEADER_HEIGHT = "h-16";
