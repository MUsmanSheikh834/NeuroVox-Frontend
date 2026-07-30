import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { ForgotForm } from "./_components/forgot-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.auth.forgot" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/forgot", locale as Locale),
  };
}

export default async function ForgotPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <ForgotForm />;
}
