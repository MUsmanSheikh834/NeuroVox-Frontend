import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { ResetForm } from "./_components/reset-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.auth.reset" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/reset", locale as Locale),
    // Gated behind a verified OTP — see the note on the /otp page.
    robots: { index: false, follow: false },
  };
}

export default async function ResetPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <ResetForm />;
}
