import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata.pages.home");
  return { title: t("title"), description: t("description") };
}

/**
 * Starter landing page. Replace this with your own marketing content — the
 * `(marketing)` layout gives it the header and footer.
 */
export default async function HomePage() {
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
