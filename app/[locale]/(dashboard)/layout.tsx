import type { PropsWithChildren } from "react";
import { DashboardShell } from "@/components/layout/dashboard-shell";

/**
 * Authenticated app pages: sidebar + header.
 *
 * Access is enforced by the middleware in `proxy.ts`; add routes to its
 * `PROTECTED_ROUTES` list when you add them under this group.
 */
export default function DashboardLayout({ children }: PropsWithChildren) {
  return <DashboardShell>{children}</DashboardShell>;
}
