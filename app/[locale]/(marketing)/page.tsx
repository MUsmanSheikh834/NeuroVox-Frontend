import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { alternatesFor } from "@/lib/seo/alternates";
import type { Locale } from "@/i18n/routing";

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

/**
 * Starter landing page. Replace this with your own marketing content — the
 * `(marketing)` layout gives it the header and footer.
 */
export default async function HomePage({ params }: Props) {
  const { locale } = await params;

  // Without this the server-side `getTranslations` below opts the route into
  // dynamic rendering, and the `generateStaticParams` on the locale segment
  // stops paying off. Every page that translates on the server needs it.
  setRequestLocale(locale);

  const t = await getTranslations("pages.home");

  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-24 text-center lg:px-6">
      <h1 className="text-balance text-4xl font-bold tracking-tight sm:text-5xl">{t("title")}</h1>
      <p className="text-pretty text-lg text-muted-foreground">{t("description")}</p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Button asChild size="lg">
          <Link href="/dashboard">{t("primaryAction")}</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/login">{t("secondaryAction")}</Link>
        </Button>
      </div>
    </section>
  );
}
