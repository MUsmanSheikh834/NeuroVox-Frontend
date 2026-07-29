import type { PropsWithChildren } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { Footer } from "@/components/layout/footer";
import { MAIN_CONTENT_ID } from "@/components/layout/skip-link";

/** Public pages: header + footer, no sidebar. */
export default function MarketingLayout({ children }: PropsWithChildren) {
  return (
    <div className="flex min-h-screen flex-col">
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
