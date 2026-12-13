"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { CheckCircle2, ChevronDown, Play } from "@/lib/icons/icons";
import { MriSliceCanvas } from "@/components/shared/mri-slice-canvas";
import {
  useCompressionLab,
  useEncodeDecodeMutation,
  usePatientCases,
  useVolumePack,
} from "@/server-states/hooks/use-neurovox";
import type { CodecOperatingPoint, MriModality } from "@/server-states/services/neurovox";
import { useOverlays } from "@/server-states/store/workspace-store";

export function CompressionScreen() {
  const t = useTranslations("neurovox.compression");
  const [selectedPair, setSelectedPair] = useState("BraTS21_00421|FLAIR");
  const [operatingPoint, setOperatingPoint] = useState<CodecOperatingPoint>("balanced");
  const [ganRefinement, setGanRefinement] = useState(false);
  const [syncSlice, setSyncSlice] = useState(78);

  const overlays = useOverlays();
  const casesQuery = usePatientCases();

  const [rawCase, rawMod] = selectedPair.split("|");
  const caseId = rawCase || "BraTS21_00421";
  const modality = (rawMod as MriModality | undefined) ?? "FLAIR";

  const labQuery = useCompressionLab({
    caseId,
    modality,
    operatingPoint,
    ganRefinement,
  });
  const packQuery = useVolumePack(caseId, modality, operatingPoint);
  const encodeMutation = useEncodeDecodeMutation();

  const lab = encodeMutation.data ?? labQuery.data;
  const pack = packQuery.data;

  const handleRunCodec = async () => {
    try {
      await encodeMutation.mutateAsync({
        case_id: caseId,
        modality,
        operating_point: operatingPoint,
        gan_refinement: ganRefinement,
      });
    } catch {
      toast.error("Codec execution failed.");
    }
  };

  // Build SVG polyline points for Rate-Distortion vs. Segmentation Retention
  const curve = lab?.rate_distortion_curve ?? [];
  const xCoords = [56, 218, 380, 542];
  const diceToY = (d: number) => {
    const clamped = Math.max(0.76, Math.min(0.93, d));
    return Math.round(140 - ((clamped - 0.76) / 0.17) * 116);
  };
  const taskPoly = curve
    .map((pt, idx) => `${xCoords[idx] ?? 542},${diceToY(pt.task_dice)}`)
    .join(" ");
  const stdPoly = curve
    .map((pt, idx) => `${xCoords[idx] ?? 542},${diceToY(pt.std_dice)}`)
    .join(" ");

  const caseOptions: Array<{ value: string; label: string }> = [
    { value: "BraTS21_00421|FLAIR", label: "BraTS21_00421 · FLAIR" },
    { value: "BraTS21_00421|T1ce", label: "BraTS21_00421 · T1ce" },
    { value: "TCGA-02-0047|FLAIR", label: "TCGA-02-0047 · FLAIR" },
    { value: "UCSF-PDGM-0142|T1ce", label: "UCSF-PDGM-0142 · T1ce" },
  ];
  for (const item of casesQuery.data?.items ?? []) {
    const key = `${item.case_id}|FLAIR`;
    if (!caseOptions.some((o) => o.value === key)) {
      caseOptions.push({ value: key, label: `${item.case_id} · FLAIR` });
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 p-4">
      <h1 className="sr-only">{t("srHeading")}</h1>

      {/* SUB-HEADER CONTROL BAR */}
      <section
        className="bg-nv-panel border-nv-border flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-3 py-2"
        aria-label="Codec operating point controls"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label
              htmlFor="lab-case-select"
              className="text-nv-muted text-[11px] whitespace-nowrap"
            >
              {t("patientCaseLabel")}
            </label>
            <div className="relative inline-flex items-center">
              <select
                id="lab-case-select"
                value={selectedPair}
                onChange={(e) => setSelectedPair(e.target.value)}
                className="bg-nv-low border-nv-border text-nv-fg font-nv-mono focus:border-nv-cyan cursor-pointer appearance-none rounded-[6px] border py-1 ps-2.5 pe-7 text-xs focus:outline-none"
              >
                {caseOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="text-nv-muted pointer-events-none absolute end-2 h-3.5 w-3.5"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="bg-nv-border hidden h-5 w-px sm:block" />

          <div className="flex items-center gap-2">
            <span className="text-nv-muted text-[11px] whitespace-nowrap">
              {t("operatingPointLabel")}
            </span>
            <div
              role="radiogroup"
              aria-label={t("operatingPointLabel")}
              className="bg-nv-low border-nv-border inline-flex items-center gap-1 rounded-[6px] border p-1"
            >
              {(
                [
                  { id: "low", label: t("opLow") },
                  { id: "balanced", label: t("opBalanced") },
                  { id: "high", label: t("opHigh") },
                ] as const
              ).map((op) => {
                const active = operatingPoint === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setOperatingPoint(op.id)}
                    className={
                      active
                        ? "bg-nv-cyan-box text-nv-on-cyan-box border-nv-cyan rounded-[4px] border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap"
                        : "text-nv-muted hover:text-nv-fg rounded-[4px] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap"
                    }
                  >
                    {op.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-2">
            <span className="text-nv-muted text-[11px] whitespace-nowrap">
              {t("ganRefinement")}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={ganRefinement}
              aria-label={t("ganRefinement")}
              onClick={() => setGanRefinement((v) => !v)}
              className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-100 ${
                ganRefinement ? "bg-nv-cyan" : "bg-nv-highest border-nv-outline border"
              }`}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full transition-transform duration-100 ${
                  ganRefinement
                    ? "bg-nv-on-cyan translate-x-3.5 rtl:-translate-x-3.5"
                    : "bg-nv-muted translate-x-0.5 rtl:-translate-x-0.5"
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            disabled={encodeMutation.isPending}
            onClick={handleRunCodec}
            className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-100 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{encodeMutation.isPending ? t("runningCodec") : t("runEncodeDecode")}</span>
          </button>
        </div>
      </section>

      {/* 1. TOP METRIC STRIP (5 KPI Cards) */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-3 lg:grid-cols-5"
        aria-label="Compression metrics summary"
      >
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-1 rounded-[8px] border p-3">
          <span className="text-nv-muted text-[11px]">{t("kpiOriginal")}</span>
          <span className="font-nv-mono text-nv-fg text-xl font-semibold tabular-nums">
            {(lab?.original_mb ?? 142.4).toFixed(1)} MB
          </span>
          <span className="font-nv-mono text-nv-muted text-[11px]">{t("kpiOriginalSub")}</span>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-1 rounded-[8px] border p-3">
          <span className="text-nv-muted text-[11px]">{t("kpiLatent")}</span>
          <span className="font-nv-mono text-nv-cyan text-xl font-semibold tabular-nums">
            {(lab?.compressed_mb ?? 7.74).toFixed(2)} MB
          </span>
          <span className="font-nv-mono text-nv-muted text-[11px]">{t("kpiLatentSub")}</span>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-1 rounded-[8px] border p-3">
          <span className="text-nv-muted text-[11px]">{t("kpiRatio")}</span>
          <span className="font-nv-mono text-nv-fg text-xl font-semibold tabular-nums">
            {(lab?.compression_ratio ?? 18.4).toFixed(1)}x
          </span>
          <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
            {(lab?.bpp ?? 0.43).toFixed(2)} bpp
          </span>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-1 rounded-[8px] border p-3">
          <span className="text-nv-muted text-[11px]">{t("kpiQuality")}</span>
          <span className="font-nv-mono text-nv-fg text-xl font-semibold tabular-nums">
            {(lab?.psnr_db ?? 36.8).toFixed(1)} dB
          </span>
          <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
            SSIM: {(lab?.ssim ?? 0.964).toFixed(3)}
          </span>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-1 rounded-[8px] border p-3">
          <span className="text-nv-muted text-[11px]">{t("kpiRetention")}</span>
          <div className="bg-nv-emerald-box border-nv-emerald/40 text-nv-on-emerald-box inline-flex w-fit items-center gap-1 rounded-[6px] border px-2 py-0.5">
            <CheckCircle2 className="text-nv-emerald h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-nv-mono text-[11px] tabular-nums">
              Dice Δ {(lab?.dice_delta_pct ?? -0.4).toFixed(1)}% ·{" "}
              {lab?.retention_status ?? "Preserved"}
            </span>
          </div>
          <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
            {(lab?.dice_after ?? 0.892).toFixed(3)} vs. {(lab?.dice_before ?? 0.896).toFixed(3)}{" "}
            orig.
          </span>
        </article>
      </section>

      {/* 2. CENTER VISUAL COMPARISON PANEL */}
      <section
        className="bg-nv-panel border-nv-border flex flex-col overflow-hidden rounded-[8px] border"
        aria-label="Visual reconstruction comparison"
      >
        <div className="bg-nv-border grid grid-cols-1 gap-px md:grid-cols-3">
          {/* Panel A: Original */}
          <div className="bg-nv-imaging flex flex-col justify-between">
            <div className="border-nv-border/60 flex items-center justify-between border-b px-3 py-1.5">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("panelOriginal")}
              </span>
              <span className="font-nv-mono text-nv-muted text-[11px]">GT</span>
            </div>
            <div className="relative flex h-60 items-center justify-center p-2">
              <MriSliceCanvas
                dimensions={pack?.dimensions ?? [48, 48, 32]}
                primaryVolumeB64={pack?.original_b64 ?? ""}
                maskB64={pack?.mask_b64}
                plane="axial"
                normalizedSlice={syncSlice / 155}
                overlays={overlays}
                ariaLabel="Original axial MRI slice with ground truth tumor segmentation mask"
              />
              <span className="font-nv-mono text-nv-muted bg-nv-panel/90 border-nv-border absolute start-2 bottom-2 rounded-[4px] border px-1.5 py-0.5 text-[11px] tabular-nums">
                Dice Ref: {(lab?.dice_before ?? 0.896).toFixed(3)}
              </span>
            </div>
          </div>

          {/* Panel B: Reconstructed */}
          <div className="bg-nv-imaging flex flex-col justify-between">
            <div className="border-nv-border/60 flex items-center justify-between border-b px-3 py-1.5">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("panelReconstructed")}
              </span>
              <span className="font-nv-mono text-nv-cyan bg-nv-cyan-box/60 rounded-[4px] px-1.5 py-0.5 text-[11px]">
                {(lab?.compression_ratio ?? 18.4).toFixed(1)}x
              </span>
            </div>
            <div className="relative flex h-60 items-center justify-center p-2">
              <MriSliceCanvas
                dimensions={pack?.dimensions ?? [48, 48, 32]}
                primaryVolumeB64={pack?.reconstructed_b64 ?? ""}
                maskB64={pack?.mask_b64}
                plane="axial"
                normalizedSlice={syncSlice / 155}
                overlays={overlays}
                ariaLabel="Decompressed axial MRI slice with predicted tumor segmentation mask"
              />
              <span className="font-nv-mono text-nv-cyan bg-nv-panel/90 border-nv-cyan/40 absolute start-2 bottom-2 rounded-[4px] border px-1.5 py-0.5 text-[11px] tabular-nums">
                Pred Dice: {(lab?.dice_after ?? 0.892).toFixed(3)}
              </span>
            </div>
          </div>

          {/* Panel C: Voxel-Wise Error Heatmap */}
          <div className="bg-nv-imaging flex flex-col justify-between">
            <div className="border-nv-border/60 flex items-center justify-between border-b px-3 py-1.5">
              <span className="font-nv-display text-nv-fg text-[13px] font-semibold">
                {t("panelHeatmap")}
              </span>
              <span className="font-nv-mono text-nv-emerald text-[11px]">{t("lowTumorError")}</span>
            </div>
            <div className="relative flex h-60 items-center justify-center p-2">
              <MriSliceCanvas
                dimensions={pack?.dimensions ?? [48, 48, 32]}
                primaryVolumeB64={pack?.residual_b64 ?? ""}
                plane="axial"
                normalizedSlice={syncSlice / 155}
                mode="heatmap"
                ariaLabel="Voxel-wise residual error heatmap"
              />
              <div className="bg-nv-panel/95 border-nv-border absolute end-2 bottom-2 flex items-center gap-1.5 rounded-[4px] border px-2 py-1">
                <span className="font-nv-mono text-nv-cyan text-[11px] tabular-nums">0.00</span>
                <div className="from-nv-indigo via-nv-cyan to-nv-rose h-2 w-16 rounded-full bg-gradient-to-r" />
                <span className="font-nv-mono text-nv-rose text-[11px] tabular-nums">0.15</span>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-nv-low border-nv-border flex items-center gap-3 border-t px-4 py-1.5">
          <label
            htmlFor="sync-slice-slider"
            className="text-nv-muted text-[11px] whitespace-nowrap"
          >
            {t("syncSliceLabel")}
          </label>
          <input
            id="sync-slice-slider"
            type="range"
            min={1}
            max={155}
            value={syncSlice}
            onChange={(e) => setSyncSlice(Number(e.target.value))}
            className="nv-slider flex-1"
          />
          <span className="font-nv-mono text-nv-fg text-[11px] whitespace-nowrap tabular-nums">
            Slice {syncSlice} / 155
          </span>
        </div>
      </section>

      {/* 3. BOTTOM 2-COLUMN ANALYTICAL ROW */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-2"
        aria-label="Rate-distortion curves and codec breakdown"
      >
        {/* Rate-Distortion SVG Curve */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-2.5 rounded-[8px] border p-3">
          <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-1.5">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("rdCurveTitle")}
            </h2>
            <span className="font-nv-mono bg-nv-cyan-box text-nv-on-cyan-box rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap">
              {t("taskLossBadge")}
            </span>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="text-nv-cyan inline-flex items-center gap-1.5 text-[11px]">
                <span className="bg-nv-cyan h-0.5 w-3" />
                {t("legendTaskCodec")}
              </span>
              <span className="text-nv-indigo inline-flex items-center gap-1.5 text-[11px]">
                <span className="border-nv-indigo w-3 border-b border-dashed" />
                {t("legendStdAe")}
              </span>
            </div>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("axisHint")}</span>
          </div>

          <div className="bg-nv-imaging border-nv-border rounded-[6px] border p-2">
            <svg
              viewBox="0 0 600 185"
              className="h-44 w-full"
              role="img"
              aria-label={t("rdCurveTitle")}
            >
              <line x1="48" y1="24" x2="552" y2="24" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="62" x2="552" y2="62" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="101" x2="552" y2="101" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="140" x2="552" y2="140" stroke="#334155" strokeWidth="1" />

              <text x="40" y="28" fill="#8083FF" fontSize="10" textAnchor="end">
                42 dB
              </text>
              <text x="40" y="66" fill="#8083FF" fontSize="10" textAnchor="end">
                37 dB
              </text>
              <text x="40" y="105" fill="#8083FF" fontSize="10" textAnchor="end">
                32 dB
              </text>
              <text x="40" y="144" fill="#8083FF" fontSize="10" textAnchor="end">
                27 dB
              </text>

              <text x="560" y="28" fill="#06B6D4" fontSize="10" textAnchor="start">
                0.93
              </text>
              <text x="560" y="66" fill="#06B6D4" fontSize="10" textAnchor="start">
                0.88
              </text>
              <text x="560" y="105" fill="#06B6D4" fontSize="10" textAnchor="start">
                0.82
              </text>
              <text x="560" y="144" fill="#06B6D4" fontSize="10" textAnchor="start">
                0.76
              </text>

              {curve.map((pt, idx) => (
                <text
                  key={pt.label}
                  x={xCoords[idx] ?? 542}
                  y="162"
                  fill={idx === 1 ? "#06B6D4" : "#94A3B8"}
                  fontSize="10"
                  textAnchor="middle"
                >
                  {pt.label}
                </text>
              ))}

              <line
                x1="218"
                y1="16"
                x2="218"
                y2="140"
                stroke="#06B6D4"
                strokeWidth="1"
                strokeDasharray="3 3"
              />

              {stdPoly ? (
                <polyline
                  fill="none"
                  stroke="#8083FF"
                  strokeWidth="1.75"
                  strokeDasharray="5 3"
                  points={stdPoly}
                />
              ) : null}
              {taskPoly ? (
                <polyline fill="none" stroke="#06B6D4" strokeWidth="2.25" points={taskPoly} />
              ) : null}
            </svg>
          </div>
        </article>

        {/* Codec Breakdown & Artifact Audit Table */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-2.5 rounded-[8px] border p-3">
          <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-1.5">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("breakdownTitle")}
            </h2>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("hwBadge")}</span>
          </header>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-nv-border border-b">
                  <th className="text-nv-muted py-2 pe-2 text-start text-[11px] font-medium">
                    {t("colTask")}
                  </th>
                  <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                    {t("colBitrate")}
                  </th>
                  <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                    {t("colRatio")}
                  </th>
                  <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                    {t("colRecon")}
                  </th>
                  <th className="text-nv-muted py-2 ps-2 text-end text-[11px] font-medium">
                    {t("colRetention")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-nv-border divide-y">
                {(lab?.codec_breakdown ?? []).map((row) => (
                  <tr key={row.task}>
                    <td className="text-nv-fg py-2.5 pe-2 text-xs">{row.task}</td>
                    <td className="font-nv-mono text-nv-fg px-2 py-2.5 text-end text-[11px] tabular-nums">
                      {row.bitrate}
                    </td>
                    <td className="font-nv-mono text-nv-cyan px-2 py-2.5 text-end text-[11px] tabular-nums">
                      {row.ratio}
                    </td>
                    <td className="font-nv-mono text-nv-muted px-2 py-2.5 text-end text-[11px] tabular-nums">
                      {row.recon_ms} ms
                    </td>
                    <td className="font-nv-mono text-nv-fg py-2.5 ps-2 text-end text-[11px] tabular-nums">
                      {row.retention_summary}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <footer className="border-nv-border border-t pt-1.5">
            <span className="text-nv-muted text-[11px]">{t("artifactNote")}</span>
          </footer>
        </article>
      </section>
    </div>
  );
}
