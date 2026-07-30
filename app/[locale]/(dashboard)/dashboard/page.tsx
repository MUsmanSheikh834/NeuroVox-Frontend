import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { DashboardContent } from "./_components/dashboard-content";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.dashboard" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/dashboard", locale as Locale),
    // Signed-in pages have nothing to offer a crawler and should not compete
    // with the marketing routes in the index.
    robots: { index: false, follow: false },
  };
}

export default async function DashboardPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <DashboardContent />;
}
