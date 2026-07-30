import { useTranslations } from "next-intl";
import { Github, Linkedin, Mail } from "@/lib/icons/icons";
import { cn } from "@/lib/tailwind-utils/utils";

const SOCIAL_LINKS = [
  { icon: Github, href: "https://github.com", labelKey: "githubLabel" },
  { icon: Linkedin, href: "https://linkedin.com", labelKey: "linkedinLabel" },
  { icon: Mail, href: "mailto:hello@example.com", labelKey: "emailLabel" },
] as const;

/**
 * Marketing footer. Server component — it renders no interactive state.
 *
 * Deliberately links nowhere by default: add entries once the pages they
 * point at actually exist, so the starter never ships broken links.
 */
export function Footer({ className }: { className?: string }) {
  const t = useTranslations("layout.footer");

  return (
    <footer className={cn("border-t border-border/40 bg-background", className)}>
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row lg:px-6">
        <div className="flex items-center gap-2">
          <span className="h-7 w-7 rounded-md bg-primary" aria-hidden="true" />
          <span className="font-semibold">{t("companyName")}</span>
        </div>

        <p className="text-sm text-muted-foreground">{t("copyright")}</p>

        <div className="flex items-center gap-2">
          {SOCIAL_LINKS.map(({ icon: Icon, href, labelKey }) => (
            <a
              key={href}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t(labelKey)}
              className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <Icon className="h-4 w-4" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}

export default Footer;
