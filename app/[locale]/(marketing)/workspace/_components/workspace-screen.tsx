"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Download, Hand, Play, RotateCcw, RotateCw, Search, ZoomIn } from "@/lib/icons/icons";
import { BrainVolume3D } from "@/components/shared/brain-volume-3d";
import { MriSliceCanvas } from "@/components/shared/mri-slice-canvas";
import { triggerFileDownload } from "@/components/shared/download-helper";
import {
  useExportBundleMutation,
  usePatientCases,
  useRunPipelineMutation,
  useVolumePack,
} from "@/server-states/hooks/use-neurovox";
import type { MriModality } from "@/server-states/services/neurovox";
import {
  useActiveCaseId,
  useActiveModality,
  useMeshOpacity,
  useOverlays,
  useSideBySide,
  useSlicePositions,
  useViewSource,
  useWorkspaceStore,
} from "@/server-states/store/workspace-store";

const MODALITIES: readonly MriModality[] = ["T1", "T1ce", "T2", "FLAIR"];

export function WorkspaceScreen() {
  const t = useTranslations("neurovox.workspace");
  const activeCaseId = useActiveCaseId();
  const activeModality = useActiveModality();
  const viewSource = useViewSource();
  const sideBySide = useSideBySide();
  const meshOpacity = useMeshOpacity();
  const overlays = useOverlays();
  const slicePositions = useSlicePositions();

  const setActiveCase = useWorkspaceStore((s) => s.setActiveCase);
  const setActiveModality = useWorkspaceStore((s) => s.setActiveModality);
  const setViewSource = useWorkspaceStore((s) => s.setViewSource);
  const setSideBySide = useWorkspaceStore((s) => s.setSideBySide);
  const setMeshOpacity = useWorkspaceStore((s) => s.setMeshOpacity);
  const toggleOverlay = useWorkspaceStore((s) => s.toggleOverlay);
  const setOverlayOpacity = useWorkspaceStore((s) => s.setOverlayOpacity);
  const setSlicePosition = useWorkspaceStore((s) => s.setSlicePosition);

  const [searchQuery, setSearchQuery] = useState("");
  const [interactionMode, setInteractionMode] = useState<"rotate" | "pan" | "zoom">("rotate");
  const [resetCounter, setResetCounter] = useState(0);

  const casesQuery = usePatientCases();
  const packQuery = useVolumePack(activeCaseId, activeModality, "balanced");
  const runPipeline = useRunPipelineMutation();
  const exportMutation = useExportBundleMutation();

  const allCases = casesQuery.data?.items ?? [];
  const filteredCases = allCases.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return item.case_id.toLowerCase().includes(q) || item.cohort.toLowerCase().includes(q);
  });

  const pack = packQuery.data;
  const primaryVolumeB64 =
    viewSource === "codec" ? (pack?.reconstructed_b64 ?? "") : (pack?.original_b64 ?? "");
  const secondaryVolumeB64 =
    viewSource === "codec" ? (pack?.original_b64 ?? "") : (pack?.reconstructed_b64 ?? "");

  const axialNum = Math.max(1, Math.round(slicePositions.axial * 155));
  const coronalNum = Math.max(1, Math.round(slicePositions.coronal * 240));
  const sagittalNum = Math.max(1, Math.round(slicePositions.sagittal * 240));

  const inferenceSec = (
    (runPipeline.data?.inference_ms ?? pack?.inference_ms ?? 1420) / 1000
  ).toFixed(2);

  const handleRunPipeline = async () => {
    try {
      await runPipeline.mutateAsync(activeCaseId);
    } catch {
      toast.error("Pipeline execution failed.");
    }
  };

  const handleExportReport = async () => {
    try {
      const res = await exportMutation.mutateAsync({
        format: "json",
        artifacts: ["segmentation", "compression", "molecular"],
        case_id: activeCaseId,
      });
      triggerFileDownload(res.filename, res.content_type, res.payload);
      toast.success(`Exported ${res.filename}`);
    } catch {
      toast.error("Failed to export report.");
    }
  };

  return (
    <div className="bg-nv-surface grid min-h-[calc(100dvh-52px)] grid-cols-1 lg:grid-cols-[260px_1fr_320px]">
      <h1 className="sr-only">{t("srHeading")}</h1>

      {/* 1. START SIDEBAR (260px — Case & Layer Controls) */}
      <aside className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 border-e p-3">
        <div className="flex flex-col gap-3">
          {/* Patient Cases */}
          <section className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("casesHeading")}
              </h2>
              <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
                {allCases.length} {t("subjectsUnit")}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="case-search" className="sr-only">
                {t("searchLabel")}
              </label>
              <div className="relative flex items-center">
                <Search
                  className="text-nv-muted pointer-events-none absolute start-2.5 h-3.5 w-3.5"
                  aria-hidden="true"
                />
                <input
                  id="case-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  className="bg-nv-low border-nv-border text-nv-fg placeholder:text-nv-muted focus:border-nv-cyan w-full rounded-[6px] border py-1 ps-8 pe-2 text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="nv-scroll flex max-h-52 flex-col gap-1.5 overflow-y-auto pe-1">
              {filteredCases.map((item) => {
                const isSelected = item.case_id === activeCaseId;
                return (
                  <button
                    key={item.case_id}
                    type="button"
                    onClick={() => setActiveCase(item.case_id, item.provenance)}
                    className={
                      isSelected
                        ? "bg-nv-high border-nv-cyan flex flex-col gap-1 rounded-[6px] border p-2 text-start transition-colors duration-100"
                        : "bg-nv-low border-nv-border hover:bg-nv-high flex flex-col gap-1 rounded-[6px] border p-2 text-start transition-colors duration-100"
                    }
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-nv-mono text-nv-fg text-xs font-medium tabular-nums">
                        {item.case_id}
                      </span>
                      <span className="bg-nv-cyan-box text-nv-on-cyan-box rounded-[4px] px-1.5 py-0.5 text-[10px] font-medium">
                        {item.cohort}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {item.modalities.map((mod) => (
                        <span
                          key={mod}
                          className="font-nv-mono text-nv-muted bg-nv-panel border-nv-border rounded-[4px] border px-1 text-[10px]"
                        >
                          {mod}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* MRI Modality Segmented Control */}
          <section className="border-nv-border flex flex-col gap-1.5 border-t pt-2.5">
            <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
              {t("modalityHeading")}
            </h2>
            <div
              role="radiogroup"
              aria-label={t("modalityHeading")}
              className="bg-nv-low border-nv-border grid grid-cols-4 gap-1 rounded-[6px] border p-1"
            >
              {MODALITIES.map((mod) => {
                const active = activeModality === mod;
                return (
                  <button
                    key={mod}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setActiveModality(mod)}
                    className={
                      active
                        ? "bg-nv-cyan-box text-nv-on-cyan-box border-nv-cyan font-nv-mono rounded-[4px] border py-1 text-[11px]"
                        : "text-nv-muted hover:text-nv-fg font-nv-mono rounded-[4px] py-1 text-[11px]"
                    }
                  >
                    {mod}
                  </button>
                );
              })}
            </div>
          </section>

          {/* View Source Toggle */}
          <section className="border-nv-border flex flex-col gap-1.5 border-t pt-2.5">
            <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
              {t("viewSourceHeading")}
            </h2>
            <div className="bg-nv-low border-nv-border grid grid-cols-2 gap-1 rounded-[6px] border p-1">
              <button
                type="button"
                onClick={() => setViewSource("original")}
                className={
                  viewSource === "original"
                    ? "bg-nv-high text-nv-fg border-nv-outline rounded-[4px] border px-1.5 py-1 text-[11px] font-medium"
                    : "text-nv-muted hover:text-nv-fg rounded-[4px] px-1.5 py-1 text-[11px] font-medium"
                }
              >
                {t("originalMri")}
              </button>
              <button
                type="button"
                onClick={() => setViewSource("codec")}
                className={
                  viewSource === "codec"
                    ? "bg-nv-high text-nv-fg border-nv-outline rounded-[4px] border px-1.5 py-1 text-[11px] font-medium"
                    : "text-nv-muted hover:text-nv-fg rounded-[4px] px-1.5 py-1 text-[11px] font-medium"
                }
              >
                {t("decompressedCodec")}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-nv-muted text-xs">{t("sideBySide")}</span>
              <button
                type="button"
                role="switch"
                aria-checked={sideBySide}
                aria-label={t("sideBySide")}
                onClick={() => setSideBySide(!sideBySide)}
                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-100 ${
                  sideBySide ? "bg-nv-cyan" : "bg-nv-highest border-nv-outline border"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full transition-transform duration-100 ${
                    sideBySide
                      ? "bg-nv-on-cyan translate-x-3.5 rtl:-translate-x-3.5"
                      : "bg-nv-muted translate-x-0.5 rtl:-translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </section>

          {/* Tumor Overlay Layers */}
          <section className="border-nv-border flex flex-col gap-2 border-t pt-2.5">
            <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
              {t("overlayHeading")}
            </h2>

            {(
              [
                { key: "wt", label: t("wtLabel"), dot: "bg-tumor-wt", slider: "nv-slider" },
                {
                  key: "tc",
                  label: t("tcLabel"),
                  dot: "bg-tumor-tc",
                  slider: "nv-slider nv-slider-amber",
                },
                {
                  key: "et",
                  label: t("etLabel"),
                  dot: "bg-tumor-et",
                  slider: "nv-slider nv-slider-rose",
                },
              ] as const
            ).map((layer) => {
              const cfg = overlays[layer.key];
              return (
                <div
                  key={layer.key}
                  className="bg-nv-low border-nv-border flex flex-col gap-1.5 rounded-[6px] border p-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${layer.dot}`} />
                      <span className="text-nv-fg text-xs">{layer.label}</span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={cfg.visible}
                      aria-label={`Toggle ${layer.label}`}
                      onClick={() => toggleOverlay(layer.key)}
                      className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-100 ${
                        cfg.visible ? "bg-nv-cyan" : "bg-nv-highest border-nv-outline border"
                      }`}
                    >
                      <span
                        className={`inline-block h-3 w-3 rounded-full transition-transform duration-100 ${
                          cfg.visible
                            ? "bg-nv-on-cyan translate-x-3.5 rtl:-translate-x-3.5"
                            : "bg-nv-muted translate-x-0.5 rtl:-translate-x-0.5"
                        }`}
                      />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={cfg.opacity}
                      aria-label={`${layer.label} opacity`}
                      onChange={(e) => setOverlayOpacity(layer.key, Number(e.target.value))}
                      className={`${layer.slider} w-full`}
                    />
                    <span className="font-nv-mono text-nv-muted w-8 text-end text-[11px] tabular-nums">
                      {cfg.opacity}%
                    </span>
                  </div>
                </div>
              );
            })}
          </section>
        </div>

        {/* Run Pipeline Action */}
        <div className="border-nv-border flex flex-col gap-1.5 border-t pt-2.5">
          <button
            type="button"
            disabled={runPipeline.isPending}
            onClick={handleRunPipeline}
            className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box inline-flex w-full items-center justify-center gap-2 rounded-[6px] px-3 py-2 text-xs font-semibold transition-colors duration-100 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("runPipeline")}</span>
          </button>
          <div className="flex items-center justify-between px-1">
            <span className="font-nv-mono text-nv-emerald flex items-center gap-1.5 text-[11px]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  runPipeline.isPending ? "bg-nv-amber" : "bg-nv-emerald"
                }`}
              />
              {runPipeline.isPending
                ? t("runningPipeline")
                : `${t("inferenceComplete")} · ${inferenceSec}s`}
            </span>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("fp16Badge")}</span>
          </div>
        </div>
      </aside>

      {/* 2. CENTER MAIN VIEWPORT (2x2 Quad-View Radiology Grid) */}
      <section
        className="bg-nv-border grid min-h-[680px] grid-cols-1 gap-px md:grid-cols-2 md:grid-rows-2"
        aria-label="Multi-planar 3D and MRI viewport"
      >
        {/* Panel 1: 3D Volumetric Render */}
        <div className="bg-nv-imaging relative flex flex-col justify-between overflow-hidden">
          <div className="bg-nv-imaging/85 border-nv-border/60 z-10 flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("render3dTitle")}
              </span>
              <span className="font-nv-mono text-nv-cyan bg-nv-cyan-box/60 rounded-[4px] px-1.5 py-0.5 text-[11px]">
                {t("meshSegBadge")}
              </span>
            </div>
            <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
              {t("rasBadge")}
            </span>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <BrainVolume3D
              brainPoints={pack?.mesh.brain_points ?? []}
              wtPoints={pack?.mesh.wt_points ?? []}
              tcPoints={pack?.mesh.tc_points ?? []}
              etPoints={pack?.mesh.et_points ?? []}
              surfaces={pack?.mesh.surfaces}
              meshOpacity={meshOpacity}
              overlays={overlays}
              interactionMode={interactionMode}
              resetCounter={resetCounter}
            />

            <div className="bg-nv-panel/90 border-nv-border text-nv-muted font-nv-mono absolute end-2 top-2 rounded-[4px] border px-1.5 py-0.5 text-[11px]">
              {t("arsHud")}
            </div>

            {/* Floating Viewport Toolbar */}
            <div className="bg-nv-panel/95 border-nv-outline absolute start-1/2 bottom-2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-[6px] border px-2 py-1">
              <button
                type="button"
                aria-label={t("rotateView")}
                onClick={() => setInteractionMode("rotate")}
                className={
                  interactionMode === "rotate"
                    ? "bg-nv-cyan-box text-nv-on-cyan-box border-nv-cyan inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
                    : "bg-nv-high text-nv-muted hover:text-nv-fg border-nv-border inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
                }
              >
                <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t("panView")}
                onClick={() => setInteractionMode("pan")}
                className={
                  interactionMode === "pan"
                    ? "bg-nv-cyan-box text-nv-on-cyan-box border-nv-cyan inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
                    : "bg-nv-high text-nv-muted hover:text-nv-fg border-nv-border inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
                }
              >
                <Hand className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t("zoomView")}
                onClick={() => setInteractionMode("zoom")}
                className={
                  interactionMode === "zoom"
                    ? "bg-nv-cyan-box text-nv-on-cyan-box border-nv-cyan inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
                    : "bg-nv-high text-nv-muted hover:text-nv-fg border-nv-border inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
                }
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t("resetView")}
                onClick={() => setResetCounter((c) => c + 1)}
                className="bg-nv-high text-nv-muted hover:text-nv-fg border-nv-border inline-flex h-7 w-7 items-center justify-center rounded-[4px] border"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <div className="bg-nv-border mx-1 h-4 w-px" />
              <div className="flex items-center gap-1.5 pe-1">
                <label
                  htmlFor="mesh-opacity-slider"
                  className="text-nv-muted text-[11px] whitespace-nowrap"
                >
                  {t("meshOpacity")}
                </label>
                <input
                  id="mesh-opacity-slider"
                  type="range"
                  min={10}
                  max={100}
                  value={meshOpacity}
                  onChange={(e) => setMeshOpacity(Number(e.target.value))}
                  className="nv-slider w-16"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Panel 2: Axial MRI Slice */}
        <div className="bg-nv-imaging relative flex flex-col justify-between overflow-hidden">
          <div className="bg-nv-imaging/85 border-nv-border/60 z-10 flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("axialTitle")}
              </span>
              <span className="font-nv-mono text-nv-muted text-[11px]">{activeModality}</span>
            </div>
            <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
              Z: {((slicePositions.axial - 0.42) * 140).toFixed(1)} mm
            </span>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-2">
            <MriSliceCanvas
              dimensions={pack?.dimensions ?? [48, 48, 32]}
              primaryVolumeB64={primaryVolumeB64}
              secondaryVolumeB64={secondaryVolumeB64}
              maskB64={pack?.mask_b64}
              plane="axial"
              normalizedSlice={slicePositions.axial}
              sideBySide={sideBySide}
              overlays={overlays}
              ariaLabel="Axial brain MRI cross-section with tumor segmentation overlay"
            />
            <span className="font-nv-mono text-nv-muted absolute start-1/2 top-1 -translate-x-1/2 text-[11px]">
              A
            </span>
            <span className="font-nv-mono text-nv-muted absolute start-1/2 bottom-1 -translate-x-1/2 text-[11px]">
              P
            </span>
            <span className="font-nv-mono text-nv-muted absolute start-2 top-1/2 -translate-y-1/2 text-[11px]">
              R
            </span>
            <span className="font-nv-mono text-nv-muted absolute end-2 top-1/2 -translate-y-1/2 text-[11px]">
              L
            </span>
            <div
              style={{ top: `${Math.round((1 - slicePositions.coronal) * 70 + 15)}%` }}
              className="bg-nv-cyan/45 pointer-events-none absolute inset-x-0 h-px"
            />
            <div
              style={{ insetInlineStart: `${Math.round(slicePositions.sagittal * 70 + 15)}%` }}
              className="bg-nv-indigo-accent/45 pointer-events-none absolute inset-y-0 w-px"
            />
          </div>

          <div className="bg-nv-low border-nv-border flex items-center gap-3 border-t px-3 py-1.5">
            <input
              type="range"
              min={1}
              max={155}
              value={axialNum}
              aria-label="Axial slice index"
              onChange={(e) => setSlicePosition("axial", Number(e.target.value) / 155)}
              className="nv-slider flex-1"
            />
            <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap tabular-nums">
              {t("slicePrefix")} {axialNum} / 155
            </span>
          </div>
        </div>

        {/* Panel 3: Coronal MRI Slice */}
        <div className="bg-nv-imaging relative flex flex-col justify-between overflow-hidden">
          <div className="bg-nv-imaging/85 border-nv-border/60 z-10 flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("coronalTitle")}
              </span>
              <span className="font-nv-mono text-nv-muted text-[11px]">{activeModality}</span>
            </div>
            <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
              Y: {((slicePositions.coronal - 0.5) * 160).toFixed(1)} mm
            </span>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-2">
            <MriSliceCanvas
              dimensions={pack?.dimensions ?? [48, 48, 32]}
              primaryVolumeB64={primaryVolumeB64}
              secondaryVolumeB64={secondaryVolumeB64}
              maskB64={pack?.mask_b64}
              plane="coronal"
              normalizedSlice={slicePositions.coronal}
              sideBySide={sideBySide}
              overlays={overlays}
              ariaLabel="Coronal brain MRI cross-section with tumor segmentation overlay"
            />
            <span className="font-nv-mono text-nv-muted absolute start-1/2 top-1 -translate-x-1/2 text-[11px]">
              S
            </span>
            <span className="font-nv-mono text-nv-muted absolute start-1/2 bottom-1 -translate-x-1/2 text-[11px]">
              I
            </span>
            <span className="font-nv-mono text-nv-muted absolute start-2 top-1/2 -translate-y-1/2 text-[11px]">
              R
            </span>
            <span className="font-nv-mono text-nv-muted absolute end-2 top-1/2 -translate-y-1/2 text-[11px]">
              L
            </span>
            <div
              style={{ top: `${Math.round((1 - slicePositions.axial) * 70 + 15)}%` }}
              className="bg-nv-cyan/45 pointer-events-none absolute inset-x-0 h-px"
            />
            <div
              style={{ insetInlineStart: `${Math.round(slicePositions.sagittal * 70 + 15)}%` }}
              className="bg-nv-indigo-accent/45 pointer-events-none absolute inset-y-0 w-px"
            />
          </div>

          <div className="bg-nv-low border-nv-border flex items-center gap-3 border-t px-3 py-1.5">
            <input
              type="range"
              min={1}
              max={240}
              value={coronalNum}
              aria-label="Coronal slice index"
              onChange={(e) => setSlicePosition("coronal", Number(e.target.value) / 240)}
              className="nv-slider flex-1"
            />
            <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap tabular-nums">
              {t("slicePrefix")} {coronalNum} / 240
            </span>
          </div>
        </div>

        {/* Panel 4: Sagittal MRI Slice */}
        <div className="bg-nv-imaging relative flex flex-col justify-between overflow-hidden">
          <div className="bg-nv-imaging/85 border-nv-border/60 z-10 flex items-center justify-between border-b px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("sagittalTitle")}
              </span>
              <span className="font-nv-mono text-nv-muted text-[11px]">{activeModality}</span>
            </div>
            <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
              X: {((slicePositions.sagittal - 0.35) * 150).toFixed(1)} mm
            </span>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden p-2">
            <MriSliceCanvas
              dimensions={pack?.dimensions ?? [48, 48, 32]}
              primaryVolumeB64={primaryVolumeB64}
              secondaryVolumeB64={secondaryVolumeB64}
              maskB64={pack?.mask_b64}
              plane="sagittal"
              normalizedSlice={slicePositions.sagittal}
              sideBySide={sideBySide}
              overlays={overlays}
              ariaLabel="Sagittal brain MRI cross-section with tumor segmentation overlay"
            />
            <span className="font-nv-mono text-nv-muted absolute start-1/2 top-1 -translate-x-1/2 text-[11px]">
              S
            </span>
            <span className="font-nv-mono text-nv-muted absolute start-1/2 bottom-1 -translate-x-1/2 text-[11px]">
              I
            </span>
            <span className="font-nv-mono text-nv-muted absolute start-2 top-1/2 -translate-y-1/2 text-[11px]">
              A
            </span>
            <span className="font-nv-mono text-nv-muted absolute end-2 top-1/2 -translate-y-1/2 text-[11px]">
              P
            </span>
            <div
              style={{ top: `${Math.round((1 - slicePositions.axial) * 70 + 15)}%` }}
              className="bg-nv-cyan/45 pointer-events-none absolute inset-x-0 h-px"
            />
            <div
              style={{ insetInlineStart: `${Math.round(slicePositions.coronal * 70 + 15)}%` }}
              className="bg-nv-indigo-accent/45 pointer-events-none absolute inset-y-0 w-px"
            />
          </div>

          <div className="bg-nv-low border-nv-border flex items-center gap-3 border-t px-3 py-1.5">
            <input
              type="range"
              min={1}
              max={240}
              value={sagittalNum}
              aria-label="Sagittal slice index"
              onChange={(e) => setSlicePosition("sagittal", Number(e.target.value) / 240)}
              className="nv-slider flex-1"
            />
            <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap tabular-nums">
              {t("slicePrefix")} {sagittalNum} / 240
            </span>
          </div>
        </div>
      </section>

      {/* 3. END INSPECTOR PANEL (320px — Stacked Metric Cards) */}
      <aside className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 border-s p-3">
        <div className="flex flex-col gap-3">
          {/* Card 1: 3D Segmentation Metrics */}
          <article className="bg-nv-low border-nv-border flex flex-col gap-3 rounded-[8px] border p-3">
            <header className="border-nv-border flex items-center justify-between border-b pb-1.5">
              <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("segMetricsTitle")}
              </h2>
              <span className="font-nv-mono text-nv-muted text-[11px]">
                {pack?.segmentation_metrics.model_version ?? "Fed-v1.2"}
              </span>
            </header>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-nv-panel border-nv-border flex flex-col gap-1 rounded-[6px] border p-2">
                <span className="text-nv-muted text-[11px]">{t("diceLabel")}</span>
                <span className="font-nv-mono text-nv-fg text-lg font-semibold tabular-nums">
                  {(pack?.segmentation_metrics.dice ?? 0.89).toFixed(2)}
                </span>
              </div>
              <div className="bg-nv-panel border-nv-border flex flex-col gap-1 rounded-[6px] border p-2">
                <span className="text-nv-muted text-[11px]">{t("iouLabel")}</span>
                <span className="font-nv-mono text-nv-fg text-lg font-semibold tabular-nums">
                  {(pack?.segmentation_metrics.iou ?? 0.81).toFixed(2)}
                </span>
              </div>
              <div className="bg-nv-panel border-nv-border flex flex-col gap-1 rounded-[6px] border p-2">
                <span className="text-nv-muted text-[11px]">{t("hd95Label")}</span>
                <span className="font-nv-mono text-nv-fg text-lg font-semibold tabular-nums">
                  {(pack?.segmentation_metrics.hd95_mm ?? 4.2).toFixed(1)}{" "}
                  <span className="text-nv-muted text-[11px]">{t("mmUnit")}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {(
                [
                  {
                    code: "WT",
                    val: pack?.segmentation_metrics.wt_dice ?? 0.92,
                    bar: "bg-tumor-wt",
                  },
                  {
                    code: "TC",
                    val: pack?.segmentation_metrics.tc_dice ?? 0.88,
                    bar: "bg-tumor-tc",
                  },
                  {
                    code: "ET",
                    val: pack?.segmentation_metrics.et_dice ?? 0.85,
                    bar: "bg-tumor-et",
                  },
                ] as const
              ).map((sub) => (
                <div key={sub.code} className="flex items-center gap-2">
                  <span className="font-nv-mono text-nv-muted w-6 text-[11px]">{sub.code}</span>
                  <div className="bg-nv-highest h-1.5 flex-1 overflow-hidden rounded-full">
                    <div
                      className={`h-full rounded-full ${sub.bar}`}
                      style={{ width: `${Math.round(sub.val * 100)}%` }}
                    />
                  </div>
                  <span className="font-nv-mono text-nv-fg w-8 text-end text-[11px] tabular-nums">
                    {sub.val.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </article>

          {/* Card 2: Compression Summary */}
          <article className="bg-nv-low border-nv-border flex flex-col gap-2.5 rounded-[8px] border p-3">
            <header className="border-nv-border flex items-center justify-between border-b pb-1.5">
              <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("compSummaryTitle")}
              </h2>
              <span className="font-nv-mono bg-nv-cyan-box text-nv-on-cyan-box rounded-[4px] px-1.5 py-0.5 text-[11px] tabular-nums">
                {(pack?.compression_summary.compression_ratio ?? 18.4).toFixed(1)}x
              </span>
            </header>

            <div className="grid grid-cols-3 gap-1.5">
              <div className="flex flex-col gap-0.5">
                <span className="text-nv-muted text-[11px]">{t("psnrSsimLabel")}</span>
                <span className="font-nv-mono text-nv-fg text-[11px] tabular-nums">
                  {(pack?.compression_summary.psnr_db ?? 38.6).toFixed(1)} dB /{" "}
                  {(pack?.compression_summary.ssim ?? 0.96).toFixed(2)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-nv-muted text-[11px]">{t("latentSizeLabel")}</span>
                <span className="font-nv-mono text-nv-cyan text-[11px] tabular-nums">
                  {(pack?.compression_summary.latent_mb ?? 7.74).toFixed(2)} MB
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-nv-muted text-[11px]">{t("diceDeltaLabel")}</span>
                <span className="font-nv-mono text-nv-emerald text-[11px] tabular-nums">
                  {(pack?.compression_summary.dice_delta_pct ?? -0.4).toFixed(1)}%
                </span>
              </div>
            </div>

            <footer className="border-nv-border flex items-center justify-end border-t pt-1.5">
              <Link
                href="/compression"
                className="text-nv-cyan hover:text-nv-on-cyan-box text-[11px] font-medium transition-colors duration-100"
              >
                {t("openCompLab")}
              </Link>
            </footer>
          </article>

          {/* Card 3: Molecular Snapshot (WHO 2021) */}
          <article className="bg-nv-low border-nv-border flex flex-col gap-2.5 rounded-[8px] border p-3">
            <header className="border-nv-border flex items-center justify-between border-b pb-1.5">
              <h2 className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("molSnapshotTitle")}
              </h2>
            </header>

            <div className="flex flex-col gap-1.5">
              {(pack?.molecular_snapshot ?? []).map((item) => {
                const isReal = item.provenance_tag.toLowerCase().includes("real");
                return (
                  <div key={item.marker} className="flex items-center justify-between gap-2">
                    <span className="text-nv-fg text-xs">{item.marker}</span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={
                          isReal
                            ? "bg-nv-emerald-box text-nv-on-emerald-box rounded-[4px] px-1.5 py-0.5 text-[10px]"
                            : "bg-nv-amber-box text-nv-on-amber-box rounded-[4px] px-1.5 py-0.5 text-[10px]"
                        }
                      >
                        {item.provenance_tag}
                      </span>
                      <span className="font-nv-mono text-nv-fg w-8 text-end text-[11px] tabular-nums">
                        {Math.round(item.probability * 100)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <footer className="border-nv-border flex items-center justify-between gap-1 border-t pt-1.5">
              <span className="text-nv-muted text-[11px]">{t("pathologyNote")}</span>
              <Link
                href="/molecular"
                className="text-nv-cyan hover:text-nv-on-cyan-box shrink-0 text-[11px] font-medium whitespace-nowrap"
              >
                {t("openMolBridge")}
              </Link>
            </footer>
          </article>
        </div>

        {/* Export Report */}
        <div className="border-nv-border border-t pt-2.5">
          <button
            type="button"
            disabled={exportMutation.isPending}
            onClick={handleExportReport}
            className="bg-nv-high text-nv-fg border-nv-border hover:bg-nv-highest inline-flex w-full items-center justify-center gap-2 rounded-[6px] border px-3 py-2 text-xs font-semibold transition-colors duration-100"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("exportReport")}</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
