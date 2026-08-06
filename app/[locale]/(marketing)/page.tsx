import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { HomeHero } from "./_components/home-hero";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.home" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/", locale as Locale),
  };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;

  // Without this the server-side `getTranslations` in the tree below opts the
  // route into dynamic rendering, and the `generateStaticParams` on the locale
  // segment stops paying off. Every page that translates on the server needs it.
  setRequestLocale(locale);

  return <HomeHero />;
}
