"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { AlertTriangle, Upload } from "@/lib/icons/icons";
import type { Pathnames } from "@/i18n/routing";
import {
  useActiveCaseCohort,
  useActiveCaseId,
  useWorkspaceStore,
} from "@/server-states/store/workspace-store";

interface NavItem {
  href: Pathnames;
  key: "overview" | "workspace" | "compression" | "federated" | "molecular" | "datasets";
}

const NAV_TABS: readonly NavItem[] = [
  { href: "/", key: "overview" },
  { href: "/workspace", key: "workspace" },
  { href: "/compression", key: "compression" },
  { href: "/federated", key: "federated" },
  { href: "/molecular", key: "molecular" },
  { href: "/datasets", key: "datasets" },
];

export function NeuroVoxHeader() {
  const t = useTranslations("neurovox.header");
  const pathname = usePathname();
  const router = useRouter();
  const activeCaseId = useActiveCaseId();
  const activeCaseCohort = useActiveCaseCohort();
  const setUploadModalOpen = useWorkspaceStore((s) => s.setUploadModalOpen);

  const isOverview = pathname === "/";

  return (
    <header className="bg-nv-panel border-nv-border z-20 flex h-[52px] min-w-0 items-center justify-between gap-2 border-b px-3">
      {/* Start: Brand Mark */}
      <Link href="/" className="flex shrink-0 items-center gap-2 focus:outline-none">
        <div className="bg-nv-high border-nv-border flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M12 2L20 6.5V17.5L12 22L4 17.5V6.5L12 2Z"
              stroke="#06B6D4"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <path
              d="M12 2V12M12 12L20 6.5M12 12L4 6.5M12 12V22"
              stroke="#6366F1"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <circle cx="12" cy="12" r="2.2" fill="#06B6D4" />
          </svg>
        </div>
        <span className="font-nv-display text-nv-fg text-[15px] font-semibold tracking-tight whitespace-nowrap">
          {t("brand")}
        </span>
      </Link>

      {/* Center: 6 Navigation Tabs */}
      <nav className="flex min-w-0 items-center gap-1 overflow-x-auto" aria-label={t("navLabel")}>
        {NAV_TABS.map((item) => {
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={
                isActive
                  ? "bg-nv-high text-nv-fg border-nv-border font-nv-body rounded-[6px] border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap"
                  : "text-nv-muted hover:text-nv-fg hover:bg-nv-high font-nv-body rounded-[6px] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap transition-colors duration-100"
              }
            >
              {t(`tabs.${item.key}`)}
            </Link>
          );
        })}
      </nav>

      {/* End: Active Case Pill + Non-Clinical Warning + Upload / Launch CTA */}
      <div className="flex shrink-0 items-center gap-1.5">
        {!isOverview ? (
          <div className="bg-nv-low border-nv-border hidden items-center gap-1.5 rounded-[6px] border px-2 py-1 whitespace-nowrap xl:inline-flex">
            <span className="bg-nv-cyan h-2 w-2 shrink-0 rounded-full" />
            <span className="font-nv-mono text-nv-fg text-[11px] tabular-nums">
              {activeCaseId} · {activeCaseCohort}
            </span>
          </div>
        ) : null}

        <div className="bg-nv-amber-box border-nv-amber text-nv-on-amber-box inline-flex items-center gap-1 rounded-full border px-2.5 py-1">
          <AlertTriangle className="text-nv-amber h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="font-nv-body text-[11px] font-medium whitespace-nowrap">
            {t("disclaimer")}
          </span>
        </div>

        {isOverview ? (
          <button
            type="button"
            onClick={() => router.push("/workspace")}
            className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box font-nv-body inline-flex items-center justify-center gap-1 rounded-[6px] px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors duration-100"
          >
            {t("launchCta")}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box font-nv-body inline-flex items-center justify-center gap-1 rounded-[6px] px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors duration-100"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t("uploadButton")}</span>
          </button>
        )}
      </div>
    </header>
  );
}
