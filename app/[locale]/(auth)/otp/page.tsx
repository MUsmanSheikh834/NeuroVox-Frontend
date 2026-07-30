import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";
import { OtpForm } from "./_components/otp-form";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.auth.otp" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/otp", locale as Locale),
    // Reachable only part-way through a password reset, so there is nothing
    // here for a crawler that arrives cold — it would only ever see a redirect.
    robots: { index: false, follow: false },
  };
}

export default async function OtpPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <OtpForm />;
}
