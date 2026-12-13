import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { CompressionScreen } from "./_components/compression-screen";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.compression" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/compression", locale as Locale),
  };
}

export default async function CompressionPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <CompressionScreen />;
}
