import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { SignupForm } from "./_components/signup-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.auth.signup" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/signup", locale as Locale),
  };
}

export default async function SignupPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <SignupForm />;
}
