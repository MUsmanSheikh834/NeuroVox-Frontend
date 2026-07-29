import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("error.notFound");

  return (
    <div className="grid min-h-screen place-items-center p-4 text-center">
      <div className="space-y-4">
        <p className="text-6xl font-bold text-muted-foreground">{t("heading")}</p>
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t("description")}</p>
        <Button asChild>
          <Link href="/">{t("primaryButton")}</Link>
        </Button>
      </div>
    </div>
  );
}
