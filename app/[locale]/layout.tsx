import type { ReactNode } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { Analytics } from "@vercel/analytics/next";
import { urduFont, arabicFont, neurovoxDisplayFont, neurovoxBodyFont } from "@/lib/fonts/fonts";
import { routing, isRtlLocale, type Locale } from "@/i18n/routing";
import { SITE_URL } from "@/lib/seo/site";
import { alternatesFor } from "@/lib/seo/alternates";
import Providers from "@/providers/providers";
import ScrollToTop from "@/components/shared/scroll-to-top";
import { SkipLink } from "@/components/layout/skip-link";
import { RouteAnnouncer } from "@/components/layout/route-announcer";
import "../globals.css";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

/** Pre-render every locale at build time instead of on first request. */
export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Omit<Props, "children">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.default" });
  const og = await getTranslations({ locale, namespace: "metadata.openGraph" });

  return {
    // Makes every relative URL below (and in child pages) resolve against the
    // real origin. Without it, Open Graph image URLs are emitted relative and
    // every scraper fails to fetch them.
    metadataBase: new URL(SITE_URL),
    title: {
      default: t("title"),
      // Child pages set a bare title; this appends the site name for them.
      template: `%s · ${og("siteName")}`,
    },
    description: t("description"),
    keywords: t("keywords"),
    alternates: alternatesFor("/", locale as Locale),
    openGraph: {
      siteName: og("siteName"),
      type: "website",
      locale,
      url: SITE_URL,
      title: t("title"),
      description: t("description"),
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function RootLayout({ children, params }: Props) {
  const { locale } = await params;

  // An unknown locale is a 404, not a silent fallback to English.
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Required for the static rendering enabled by generateStaticParams.
  setRequestLocale(locale);

  const messages = await getMessages();
  const isRtl = isRtlLocale(locale);

  // Latin text always uses Geist; Urdu and Arabic each get their own face.
  const fontVariables = `${GeistSans.variable} ${GeistMono.variable} ${neurovoxDisplayFont.variable} ${neurovoxBodyFont.variable} ${urduFont.variable} ${arabicFont.variable}`;
  const bodyFont = isRtl ? (locale === "ar" ? "font-arabic" : "font-urdu") : "font-sans";

  return (
    <html lang={locale} dir={isRtl ? "rtl" : "ltr"} suppressHydrationWarning>
      <body className={`${bodyFont} ${fontVariables} antialiased`}>
        <NextIntlClientProvider messages={messages}>
          {/* First focusable element on every page — WCAG 2.4.1. */}
          <SkipLink />
          {/* Restores the focus reset a client-side navigation would otherwise skip. */}
          <RouteAnnouncer />
          <Providers>{children}</Providers>
          <ScrollToTop />
        </NextIntlClientProvider>
        <Analytics />
      </body>
    </html>
  );
}
