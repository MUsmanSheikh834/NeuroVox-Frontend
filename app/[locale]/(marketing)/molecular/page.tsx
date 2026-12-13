import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { MolecularScreen } from "./_components/molecular-screen";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.molecular" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/molecular", locale as Locale),
  };
}

export default async function MolecularPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <MolecularScreen />;
}
