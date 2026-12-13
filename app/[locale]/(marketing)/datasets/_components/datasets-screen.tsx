"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, Check, FileCode2, FileText, Layers, ShieldCheck } from "@/lib/icons/icons";
import { triggerFileDownload } from "@/components/shared/download-helper";
import { useDatasetsOverview, useExportBundleMutation } from "@/server-states/hooks/use-neurovox";

const ARTIFACT_KEYS = ["segmentation", "federated", "compression", "molecular", "splits"] as const;

export function DatasetsScreen() {
  const t = useTranslations("neurovox.datasets");
  const dsQuery = useDatasetsOverview();
  const exportMutation = useExportBundleMutation();

  const [selectedArtifacts, setSelectedArtifacts] = useState<string[]>([...ARTIFACT_KEYS]);
  const [statusLabel, setStatusLabel] = useState<string | null>(null);

  const ds = dsQuery.data;

  const toggleArtifact = (key: string) => {
    setSelectedArtifacts((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleExport = async (format: "json" | "csv" | "summary") => {
    if (selectedArtifacts.length === 0) {
      toast.error("Select at least one artifact to export.");
      return;
    }
    try {
      const res = await exportMutation.mutateAsync({
        format,
        artifacts: selectedArtifacts,
      });
      triggerFileDownload(res.filename, res.content_type, res.payload);
      setStatusLabel(`Prepared: ${res.filename}`);
      toast.success(`Downloaded ${res.filename}`);
    } catch {
      toast.error("Failed to generate research bundle.");
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 p-4">
      {/* 1. DATASET REGISTRY & ACCESS AUDIT */}
      <article className="bg-nv-panel border-nv-border flex flex-col gap-3 rounded-[8px] border p-3">
        <header className="border-nv-border flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div className="flex items-center gap-2">
            <h1 className="font-nv-display text-nv-fg text-[15px] font-semibold">{t("heading")}</h1>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("cohortsCount")}</span>
          </div>
          <span className="font-nv-mono text-nv-cyan bg-nv-cyan-box rounded-[4px] px-1.5 py-0.5 text-[11px]">
            {t("formatBadge")}
          </span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-nv-border border-b">
                <th className="text-nv-muted py-2 pe-3 text-start text-[11px] font-medium">
                  {t("colCohort")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colRole")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colModalities")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colSegLabels")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colMolLabels")}
                </th>
                <th className="text-nv-muted py-2 ps-2 text-end text-[11px] font-medium">
                  {t("colAuditStatus")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-nv-border divide-y">
              {(ds?.cohorts ?? []).map((row) => {
                const statusLower = row.audit_status.toLowerCase();
                const badgeClass = statusLower.includes("verified")
                  ? "bg-nv-emerald-box text-nv-on-emerald-box border-nv-emerald/40 border"
                  : statusLower.includes("overlap")
                    ? "bg-nv-cyan-box text-nv-on-cyan-box border-nv-cyan/40 border"
                    : statusLower.includes("candidate")
                      ? "bg-nv-amber-box text-nv-on-amber-box"
                      : "bg-nv-indigo-box text-nv-on-indigo-box";

                return (
                  <tr key={row.cohort}>
                    <td className="font-nv-mono text-nv-fg py-2 pe-3 text-xs">{row.cohort}</td>
                    <td className="text-nv-muted px-2 py-2 text-xs">{row.role}</td>
                    <td className="font-nv-mono text-nv-fg px-2 py-2 text-[11px]">
                      {row.modalities}
                    </td>
                    <td className="font-nv-mono text-nv-fg px-2 py-2 text-[11px]">
                      {row.seg_labels}
                    </td>
                    <td className="font-nv-mono text-nv-cyan px-2 py-2 text-[11px]">
                      {row.molecular_labels}
                    </td>
                    <td className="py-2 ps-2 text-end">
                      <span
                        className={`rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap ${badgeClass}`}
                      >
                        {row.audit_status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>

      {/* 2. MIDDLE 2-COLUMN ROW */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-2"
        aria-label="Split leakage guard and experiment registry"
      >
        {/* Patient-Level Split & Leakage Guard */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3">
          <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("splitTitle")}
            </h2>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("disjointBadge")}</span>
          </header>

          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-nv-muted text-[11px]">{t("partitionSub")}</span>
              <span className="font-nv-mono text-nv-fg text-[11px] tabular-nums">
                {(ds?.split_audit.total_subjects ?? 1995).toLocaleString()} Total Subjects
              </span>
            </div>

            <div className="border-nv-border flex h-6 w-full overflow-hidden rounded-[6px] border">
              <div
                className="bg-nv-cyan flex h-full items-center justify-center"
                style={{ width: `${ds?.split_audit.train_pct ?? 70}%` }}
              >
                <span className="font-nv-mono text-nv-on-cyan text-[11px] font-medium tabular-nums">
                  Train {ds?.split_audit.train_pct ?? 70}%
                </span>
              </div>
              <div
                className="bg-nv-indigo flex h-full items-center justify-center"
                style={{ width: `${ds?.split_audit.val_pct ?? 15}%` }}
              >
                <span className="font-nv-mono text-nv-surface text-[11px] font-medium tabular-nums">
                  Val {ds?.split_audit.val_pct ?? 15}%
                </span>
              </div>
              <div
                className="bg-nv-amber flex h-full items-center justify-center"
                style={{ width: `${ds?.split_audit.test_pct ?? 15}%` }}
              >
                <span className="font-nv-mono text-nv-on-amber text-[11px] font-medium tabular-nums">
                  Test {ds?.split_audit.test_pct ?? 15}%
                </span>
              </div>
            </div>
          </div>

          <div className="bg-nv-emerald-box border-nv-emerald/40 text-nv-on-emerald-box flex items-center gap-2 rounded-[6px] border px-3 py-2">
            <ShieldCheck className="text-nv-emerald h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="text-xs">{t("zeroOverlapMsg")}</span>
          </div>

          <div className="border-nv-border flex flex-col gap-1.5 border-t pt-2">
            <span className="text-nv-muted text-[11px]">{t("preprocLabel")}</span>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(ds?.preprocessing_steps ?? []).map((step, idx, arr) => (
                <div
                  key={step}
                  className="bg-nv-low border-nv-border flex items-center justify-between gap-1 rounded-[6px] border p-1.5"
                >
                  <span className="font-nv-mono text-nv-fg text-[11px]">{step}</span>
                  {idx === arr.length - 1 ? (
                    <Check className="text-nv-emerald h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <ArrowRight
                      className="text-nv-cyan h-3.5 w-3.5 shrink-0 rtl:rotate-180"
                      aria-hidden="true"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Reproducibility & Experiment Registry (FR-05) */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3">
          <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("registryTitle")}
            </h2>
            <span className="font-nv-mono text-nv-muted text-[11px]">
              {ds?.software_stack ?? "PyTorch 2.15 · MONAI 1.6"}
            </span>
          </header>

          <div className="flex flex-col gap-1.5">
            {(ds?.experiment_runs ?? []).map((run) => (
              <div
                key={run.run_id}
                className="bg-nv-low border-nv-border flex flex-wrap items-center justify-between gap-2 rounded-[6px] border px-2.5 py-2"
              >
                <div className="flex items-center gap-2">
                  <span className="font-nv-mono text-nv-cyan text-xs font-medium">
                    {run.run_id}
                  </span>
                  <span className="text-nv-muted bg-nv-panel border-nv-border rounded-[4px] border px-1.5 py-0.5 text-[11px]">
                    {run.module}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-nv-mono text-nv-fg text-[11px] tabular-nums">
                    Seed {run.seed}
                  </span>
                  <span className="font-nv-mono bg-nv-indigo-box text-nv-on-indigo-box rounded-[4px] px-1.5 py-0.5 text-[11px]">
                    {run.config_file}
                  </span>
                  <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
                    {run.timestamp}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* 3. UNIFIED EVALUATION & EXPORT CENTER (FR-12) */}
      <article className="bg-nv-panel border-nv-border flex flex-col gap-3 rounded-[8px] border p-3">
        <header className="border-nv-border flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <div className="flex items-center gap-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("exportTitle")}
            </h2>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("exportSub")}</span>
          </div>
          <span className="font-nv-mono text-nv-emerald text-[11px]">
            {statusLabel ?? `${selectedArtifacts.length} / 5 ${t("artifactsReady")}`}
          </span>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {(
              [
                { id: "segmentation", label: t("artSeg") },
                { id: "federated", label: t("artFl") },
                { id: "compression", label: t("artComp") },
                { id: "molecular", label: t("artMol") },
                { id: "splits", label: t("artSplits") },
              ] as const
            ).map((art) => (
              <label
                key={art.id}
                htmlFor={`chk-${art.id}`}
                className="inline-flex cursor-pointer items-center gap-1.5"
              >
                <input
                  id={`chk-${art.id}`}
                  type="checkbox"
                  checked={selectedArtifacts.includes(art.id)}
                  onChange={() => toggleArtifact(art.id)}
                  className="bg-nv-low border-nv-outline text-nv-cyan rounded-[4px]"
                />
                <span className="text-nv-fg text-xs">{art.label}</span>
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportMutation.isPending}
              onClick={() => handleExport("json")}
              className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box inline-flex items-center justify-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-100"
            >
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("btnJson")}</span>
            </button>

            <button
              type="button"
              disabled={exportMutation.isPending}
              onClick={() => handleExport("csv")}
              className="bg-nv-high text-nv-fg border-nv-border hover:bg-nv-highest inline-flex items-center justify-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-100"
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("btnCsv")}</span>
            </button>

            <button
              type="button"
              disabled={exportMutation.isPending}
              onClick={() => handleExport("summary")}
              className="bg-nv-high text-nv-fg border-nv-border hover:bg-nv-highest inline-flex items-center justify-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-100"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("btnSummary")}</span>
            </button>
          </div>
        </div>
      </article>
    </div>
  );
}
