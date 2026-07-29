import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata.pages.dashboard");
  return { title: t("title"), description: t("description") };
}

/**
 * Starter dashboard page. The `(dashboard)` layout supplies the sidebar and
 * header, so pages in this group only render their own content.
 */
export default async function DashboardPage() {
  const t = await getTranslations("dashboard");

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("description")}</p>
      </header>

      <div className="rounded-lg border border-dashed border-border p-12 text-center text-sm text-muted-foreground">
        {t("emptyState")}
      </div>
    </div>
  );
}
