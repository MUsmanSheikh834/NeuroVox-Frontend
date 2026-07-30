import type { PropsWithChildren } from "react";
import { setRequestLocale } from "next-intl/server";
import { DashboardShell } from "@/components/layout/dashboard-shell";

type Props = PropsWithChildren<{ params: Promise<{ locale: string }> }>;

/**
 * Authenticated app pages: sidebar + header.
 *
 * Access is enforced by the middleware in `proxy.ts`; add routes to its
 * `PROTECTED_ROUTES` list when you add them under this group.
 */
export default async function DashboardLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <DashboardShell>{children}</DashboardShell>;
}
