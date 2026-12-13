import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { FederatedScreen } from "./_components/federated-screen";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.federated" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/federated", locale as Locale),
  };
}

export default async function FederatedPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <FederatedScreen />;
}
