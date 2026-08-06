import type { PropsWithChildren } from "react";
import { setRequestLocale } from "next-intl/server";
import { SiteHeader } from "@/components/layout/site-header";
import { Footer } from "@/components/layout/footer";
import { MAIN_CONTENT_ID } from "@/components/layout/skip-link";

type Props = PropsWithChildren<{ params: Promise<{ locale: string }> }>;

/** Public pages: header + footer, no sidebar. */
export default async function MarketingLayout({ children, params }: Props) {
  const { locale } = await params;

  // `Footer` translates on the server, so this layout is request-scoped unless
  // the locale is set explicitly — and without it the whole route falls back to
  // dynamic rendering. Every layout that renders a server-translated child
  // needs this line, not just the root one.
  setRequestLocale(locale);

  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      {/* tabIndex={-1} makes this a valid skip-link target without adding it
          to the tab order. */}
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
    </div>
  );
}
