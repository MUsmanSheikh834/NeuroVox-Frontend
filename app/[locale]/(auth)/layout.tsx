import { type PropsWithChildren } from "react";
import { setRequestLocale } from "next-intl/server";
import { MAIN_CONTENT_ID } from "@/components/layout/skip-link";
import { NextLogo } from "@/components/shared/next-logo";

type Props = PropsWithChildren<{ params: Promise<{ locale: string }> }>;

/**
 * Auth pages: decorative split panel + centred form.
 *
 * Server component — nothing here is interactive.
 */
export default async function AuthLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    // A grid with named tracks rather than two floated percentages: the split
    // is stated once, the form column is sized in `rem` so it does not shrink
    // below a usable width on a 13" laptop, and the image takes the remainder.
    <div className="grid min-h-dvh grid-cols-1 md:grid-cols-[1fr_28rem]">
      {/* Decorative only: `aria-hidden` keeps the brand panel out of the
          accessibility tree rather than announcing a meaningless graphic. */}
      <div className="hidden items-center justify-center bg-muted p-12 md:flex" aria-hidden="true">
        <NextLogo className="w-full max-w-[12rem]" />
      </div>

      <main
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        className="flex w-full items-center justify-center p-6 focus:outline-none"
      >
        <div className="w-full max-w-sm space-y-6">{children}</div>
      </main>
    </div>
  );
}
