"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  CheckCircle2,
  Database,
  FlaskConical,
  Minimize2,
  Network,
} from "@/lib/icons/icons";
import { BrainVolume3D } from "@/components/shared/brain-volume-3d";
import { useBackendHealth, useVolumePack } from "@/server-states/hooks/use-neurovox";
import { useOverlays } from "@/server-states/store/workspace-store";

export function OverviewScreen() {
  const t = useTranslations("neurovox.overview");
  const healthQuery = useBackendHealth();
  const previewPack = useVolumePack("BraTS21_00421", "T1ce", "balanced");
  const overlays = useOverlays();

  const backendOnline = healthQuery.data?.status === "ok";

  return (
    <div className="grid min-h-[calc(100dvh-52px)] grid-rows-[1fr_auto]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-5 p-5">
        {/* 1. HERO SECTION */}
        <section
          className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12"
          aria-label="Platform overview"
        >
          <div className="flex flex-col items-start gap-3 lg:col-span-7">
            <div className="bg-nv-indigo-box border-nv-indigo/40 text-nv-on-indigo-box inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1">
              <span className="bg-nv-cyan h-1.5 w-1.5 shrink-0 rounded-full" />
              <span className="font-nv-mono text-[11px]">{t("eyebrow")}</span>
            </div>

            <h1 className="font-nv-display text-nv-fg text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-[36px] lg:leading-[42px]">
              {t("title")}
            </h1>

            <p className="font-nv-body text-nv-muted max-w-prose text-[13px] leading-[18px]">
              {t("subtitle")}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/workspace"
                className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box font-nv-body inline-flex items-center justify-center gap-2 rounded-[6px] px-4 py-2 text-xs font-semibold transition-colors duration-100"
              >
                <Box className="h-4 w-4" aria-hidden="true" />
                <span>{t("openWorkspace")}</span>
              </Link>

              <Link
                href="/datasets"
                className="bg-nv-panel text-nv-fg border-nv-border hover:bg-nv-high font-nv-body inline-flex items-center justify-center gap-2 rounded-[6px] border px-4 py-2 text-xs font-semibold transition-colors duration-100"
              >
                <Database className="h-4 w-4" aria-hidden="true" />
                <span>{t("exploreDatasets")}</span>
              </Link>
            </div>
          </div>

          {/* Interactive 3D Volumetric Preview Card */}
          <div className="lg:col-span-5">
            <div className="bg-nv-imaging border-nv-border relative flex h-[290px] items-center justify-center overflow-hidden rounded-[10px] border p-3">
              <BrainVolume3D
                brainPoints={previewPack.data?.mesh.brain_points ?? []}
                wtPoints={previewPack.data?.mesh.wt_points ?? []}
                tcPoints={previewPack.data?.mesh.tc_points ?? []}
                etPoints={previewPack.data?.mesh.et_points ?? []}
                surfaces={previewPack.data?.mesh.surfaces}
                meshOpacity={48}
                overlays={overlays}
                interactionMode="rotate"
                resetCounter={0}
              />

              <div className="bg-nv-panel/90 border-nv-border absolute start-3 top-3 flex items-center gap-1.5 rounded-[6px] border px-2 py-1">
                <span className="bg-tumor-wt h-2 w-2 shrink-0 rounded-full" />
                <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap">
                  {t("pills.unet")}
                </span>
              </div>

              <div className="bg-nv-panel/90 border-nv-border absolute end-3 top-3 flex items-center gap-1.5 rounded-[6px] border px-2 py-1">
                <span className="bg-nv-indigo h-2 w-2 shrink-0 rounded-full" />
                <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap">
                  {t("pills.flower")}
                </span>
              </div>

              <div className="bg-nv-panel/90 border-nv-border absolute start-3 bottom-3 flex items-center gap-1.5 rounded-[6px] border px-2 py-1">
                <span className="bg-tumor-tc h-2 w-2 shrink-0 rounded-full" />
                <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap">
                  {t("pills.codec")}
                </span>
              </div>

              <div className="bg-nv-panel/90 border-nv-border absolute end-3 bottom-3 flex items-center gap-1.5 rounded-[6px] border px-2 py-1">
                <span className="bg-tumor-et h-2 w-2 shrink-0 rounded-full" />
                <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap">
                  {t("pills.markers")}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 2. END-TO-END PIPELINE ARCHITECTURE STRIP */}
        <section className="flex flex-col gap-2" aria-label={t("pipelineHeading")}>
          <div className="flex items-center justify-between">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("pipelineHeading")}
            </h2>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("pipelineBadge")}</span>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-2 md:grid-cols-5">
            {(
              [
                {
                  num: t("steps.s1Num"),
                  title: t("steps.s1Title"),
                  meta: t("steps.s1Meta"),
                  done: false,
                },
                {
                  num: t("steps.s2Num"),
                  title: t("steps.s2Title"),
                  meta: t("steps.s2Meta"),
                  done: false,
                },
                {
                  num: t("steps.s3Num"),
                  title: t("steps.s3Title"),
                  meta: t("steps.s3Meta"),
                  done: false,
                },
                {
                  num: t("steps.s4Num"),
                  title: t("steps.s4Title"),
                  meta: t("steps.s4Meta"),
                  done: false,
                },
                {
                  num: t("steps.s5Num"),
                  title: t("steps.s5Title"),
                  meta: t("steps.s5Meta"),
                  done: true,
                },
              ] as const
            ).map((step) => (
              <div
                key={step.num}
                className="bg-nv-panel border-nv-border relative flex flex-col justify-between gap-1 rounded-[8px] border p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-nv-mono text-nv-cyan text-[11px]">{step.num}</span>
                  {step.done ? (
                    <CheckCircle2 className="text-nv-emerald h-4 w-4" aria-hidden="true" />
                  ) : (
                    <ArrowRight
                      className="text-nv-muted h-4 w-4 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <h3 className="font-nv-body text-nv-fg text-[13px] font-semibold">{step.title}</h3>
                <p className="font-nv-mono text-nv-muted text-[11px]">{step.meta}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 3. QUICK-LAUNCH MODULE CARDS */}
        <section className="flex flex-col gap-2" aria-label={t("modulesHeading")}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("modulesHeading")}
            </h2>
            <span className="font-nv-body text-nv-muted text-xs">{t("modulesSub")}</span>
          </div>

          <div className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-2">
            <Link
              href="/workspace"
              className="bg-nv-panel border-nv-border hover:bg-nv-high hover:border-nv-cyan flex h-full items-start justify-between gap-3 rounded-[8px] border p-4 transition-colors duration-100"
            >
              <div className="flex items-start gap-3">
                <div className="bg-nv-cyan-box border-nv-cyan/40 flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border">
                  <Box className="text-nv-cyan h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-nv-display text-nv-fg text-[15px] font-semibold">
                    {t("modules.m1Title")}
                  </h3>
                  <p className="font-nv-body text-nv-muted text-xs">{t("modules.m1Desc")}</p>
                </div>
              </div>
              <ArrowUpRight className="text-nv-muted mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href="/compression"
              className="bg-nv-panel border-nv-border hover:bg-nv-high hover:border-nv-cyan flex h-full items-start justify-between gap-3 rounded-[8px] border p-4 transition-colors duration-100"
            >
              <div className="flex items-start gap-3">
                <div className="bg-nv-indigo-box border-nv-indigo/40 flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border">
                  <Minimize2 className="text-nv-indigo h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-nv-display text-nv-fg text-[15px] font-semibold">
                    {t("modules.m2Title")}
                  </h3>
                  <p className="font-nv-body text-nv-muted text-xs">{t("modules.m2Desc")}</p>
                </div>
              </div>
              <ArrowUpRight className="text-nv-muted mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href="/federated"
              className="bg-nv-panel border-nv-border hover:bg-nv-high hover:border-nv-cyan flex h-full items-start justify-between gap-3 rounded-[8px] border p-4 transition-colors duration-100"
            >
              <div className="flex items-start gap-3">
                <div className="bg-nv-cyan-box border-nv-cyan/40 flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border">
                  <Network className="text-nv-cyan h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-nv-display text-nv-fg text-[15px] font-semibold">
                    {t("modules.m3Title")}
                  </h3>
                  <p className="font-nv-body text-nv-muted text-xs">{t("modules.m3Desc")}</p>
                </div>
              </div>
              <ArrowUpRight className="text-nv-muted mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <Link
              href="/molecular"
              className="bg-nv-panel border-nv-border hover:bg-nv-high hover:border-nv-cyan flex h-full items-start justify-between gap-3 rounded-[8px] border p-4 transition-colors duration-100"
            >
              <div className="flex items-start gap-3">
                <div className="bg-nv-emerald-box border-nv-emerald/40 flex h-10 w-10 shrink-0 items-center justify-center rounded-[6px] border">
                  <FlaskConical className="text-nv-emerald h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <h3 className="font-nv-display text-nv-fg text-[15px] font-semibold">
                    {t("modules.m4Title")}
                  </h3>
                  <p className="font-nv-body text-nv-muted text-xs">{t("modules.m4Desc")}</p>
                </div>
              </div>
              <ArrowUpRight className="text-nv-muted mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      {/* 4. COMPACT FOOTER */}
      <footer className="bg-nv-panel border-nv-border flex flex-wrap items-center justify-between gap-3 border-t px-5 py-2">
        <span className="font-nv-body text-nv-muted text-xs">{t("footerNotice")}</span>
        <div
          className={
            backendOnline
              ? "bg-nv-emerald-box border-nv-emerald/40 text-nv-on-emerald-box inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5"
              : "bg-nv-amber-box border-nv-amber/40 text-nv-on-amber-box inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5"
          }
        >
          <span
            className={`h-2 w-2 shrink-0 rounded-full ${backendOnline ? "bg-nv-emerald" : "bg-nv-amber"}`}
          />
          <span className="font-nv-mono text-[11px]">
            {backendOnline
              ? t("backendReady")
              : healthQuery.isLoading
                ? t("backendChecking")
                : t("backendOffline")}
          </span>
        </div>
      </footer>
    </div>
  );
}
