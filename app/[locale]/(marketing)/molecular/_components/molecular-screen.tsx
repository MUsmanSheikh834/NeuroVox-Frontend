"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, FlaskConical, Lock, Search } from "@/lib/icons/icons";
import { useMolecularBridge } from "@/server-states/hooks/use-neurovox";

export function MolecularScreen() {
  const t = useTranslations("neurovox.molecular");
  const [auditFilter, setAuditFilter] = useState("");
  const molQuery = useMolecularBridge();
  const mol = molQuery.data;

  const regimes = mol?.ablation_regimes ?? [];
  const noBridge = regimes[0];
  const convAug = regimes[1];
  const synBridge = regimes[2];

  const barY = (val: number) =>
    Math.round(105 - ((Math.max(0.4, Math.min(1, val)) - 0.4) / 0.6) * 90);
  const barH = (val: number) => 105 - barY(val);

  const rocPts = mol?.roc_curve ?? [];
  const rocBridgePoly = rocPts
    .map((p) => `${Math.round(36 + p.fpr * 304)},${Math.round(125 - p.tpr_bridge * 110)}`)
    .join(" ");
  const rocBasePoly = rocPts
    .map((p) => `${Math.round(36 + p.fpr * 304)},${Math.round(125 - p.tpr_baseline * 110)}`)
    .join(" ");

  const filteredCases = (mol?.audit_cases ?? []).filter((c) => {
    const q = auditFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.patient_id.toLowerCase().includes(q) ||
      c.cohort.toLowerCase().includes(q) ||
      c.biopsy_reference.toLowerCase().includes(q)
    );
  });

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 p-4">
      <h1 className="sr-only">{t("srHeading")}</h1>

      {/* TOP CONTEXT BANNER */}
      <section
        className="bg-nv-indigo-box/70 border-nv-indigo/40 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-3 py-2"
        aria-label="Evaluation context"
      >
        <div className="flex items-center gap-2">
          <FlaskConical className="text-nv-indigo h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="text-nv-on-indigo-box text-xs">{t("contextBanner")}</p>
        </div>
        <span className="font-nv-mono text-nv-on-indigo-box text-[11px] whitespace-nowrap tabular-nums">
          Holdout n={mol?.holdout_count ?? 186}
        </span>
      </section>

      {/* 1. TOP ROW — 3 WHO 2021 MOLECULAR MARKER CARDS */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-3"
        aria-label="WHO 2021 Molecular Marker Performance"
      >
        {(mol?.markers ?? []).map((marker, idx) => (
          <article
            key={marker.name}
            className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3"
          >
            <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-1.5">
              <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
                {marker.name}
              </h2>
              <span
                className={
                  idx === 0
                    ? "bg-nv-emerald-box text-nv-on-emerald-box border-nv-emerald/40 rounded-[4px] border px-1.5 py-0.5 text-[11px] whitespace-nowrap"
                    : idx === 1
                      ? "font-nv-mono bg-nv-indigo-box text-nv-on-indigo-box rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap"
                      : "font-nv-mono bg-nv-amber-box text-nv-on-amber-box rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap"
                }
              >
                {marker.badge}
              </span>
            </header>

            <div className="grid grid-cols-3 gap-2">
              <div className="bg-nv-low border-nv-border flex flex-col gap-1 rounded-[6px] border p-2">
                <span className="text-nv-muted text-[11px]">AUROC</span>
                <span className="font-nv-mono text-nv-cyan text-lg font-semibold tabular-nums">
                  {marker.auroc.toFixed(3)}
                </span>
              </div>
              <div className="bg-nv-low border-nv-border flex flex-col gap-1 rounded-[6px] border p-2">
                <span className="text-nv-muted text-[11px]">F1-Score</span>
                <span className="font-nv-mono text-nv-fg text-lg font-semibold tabular-nums">
                  {marker.f1.toFixed(3)}
                </span>
              </div>
              <div className="bg-nv-low border-nv-border flex flex-col gap-1 rounded-[6px] border p-2">
                <span className="text-nv-muted text-[11px]">ECE</span>
                <span className="font-nv-mono text-nv-emerald text-lg font-semibold tabular-nums">
                  {marker.ece.toFixed(3)}
                </span>
              </div>
            </div>

            <div className="border-nv-border flex items-center justify-between border-t pt-1.5">
              <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
                Sensitivity: {marker.sensitivity_pct.toFixed(1)}%
              </span>
              <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
                Specificity: {marker.specificity_pct.toFixed(1)}%
              </span>
            </div>
          </article>
        ))}
      </section>

      {/* 2. MIDDLE 2-COLUMN ANALYTICAL ROW */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-12"
        aria-label="Synthetic bridge ablation and feature provenance"
      >
        {/* Synthetic Bridge Ablation */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3 lg:col-span-7">
          <header className="border-nv-border flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("ablationTitle")}
            </h2>
            <span className="bg-nv-emerald-box text-nv-on-emerald-box border-nv-emerald/40 inline-flex items-center gap-1 rounded-[4px] border px-2 py-0.5 text-[11px]">
              <Lock className="text-nv-emerald h-3 w-3" aria-hidden="true" />
              <span>{t("holdoutLock")}</span>
            </span>
          </header>

          <div className="bg-nv-imaging border-nv-border rounded-[6px] border p-2">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-nv-muted text-[11px]">{t("regimeChartSub")}</span>
              <div className="flex items-center gap-3">
                <span className="text-nv-muted inline-flex items-center gap-1 text-[11px]">
                  <span className="bg-nv-outline h-2 w-2 rounded-[2px]" />
                  {t("legendNoBridge")}
                </span>
                <span className="text-nv-indigo inline-flex items-center gap-1 text-[11px]">
                  <span className="bg-nv-indigo h-2 w-2 rounded-[2px]" />
                  {t("legendConvAug")}
                </span>
                <span className="text-nv-cyan inline-flex items-center gap-1 text-[11px]">
                  <span className="bg-nv-cyan h-2 w-2 rounded-[2px]" />
                  {t("legendSynBridge")}
                </span>
              </div>
            </div>

            <svg
              viewBox="0 0 560 135"
              className="h-32 w-full"
              role="img"
              aria-label={t("ablationTitle")}
            >
              <line x1="36" y1="15" x2="544" y2="15" stroke="#1F2937" strokeWidth="1" />
              <line x1="36" y1="45" x2="544" y2="45" stroke="#1F2937" strokeWidth="1" />
              <line x1="36" y1="75" x2="544" y2="75" stroke="#1F2937" strokeWidth="1" />
              <line x1="36" y1="105" x2="544" y2="105" stroke="#334155" strokeWidth="1" />

              <text x="30" y="19" fill="#94A3B8" fontSize="9" textAnchor="end">
                1.0
              </text>
              <text x="30" y="49" fill="#94A3B8" fontSize="9" textAnchor="end">
                0.8
              </text>
              <text x="30" y="79" fill="#94A3B8" fontSize="9" textAnchor="end">
                0.6
              </text>
              <text x="30" y="109" fill="#94A3B8" fontSize="9" textAnchor="end">
                0.4
              </text>

              {(
                [
                  {
                    label: "AUROC",
                    x0: 64,
                    v0: noBridge?.auroc ?? 0.831,
                    v1: convAug?.auroc ?? 0.864,
                    v2: synBridge?.auroc ?? 0.914,
                  },
                  {
                    label: "Sensitivity",
                    x0: 188,
                    v0: noBridge?.sensitivity ?? 0.784,
                    v1: convAug?.sensitivity ?? 0.821,
                    v2: synBridge?.sensitivity ?? 0.889,
                  },
                  {
                    label: "Specificity",
                    x0: 312,
                    v0: noBridge?.specificity ?? 0.812,
                    v1: convAug?.specificity ?? 0.847,
                    v2: synBridge?.specificity ?? 0.902,
                  },
                  {
                    label: "F1-Score",
                    x0: 436,
                    v0: noBridge?.f1 ?? 0.796,
                    v1: convAug?.f1 ?? 0.833,
                    v2: synBridge?.f1 ?? 0.895,
                  },
                ] as const
              ).map((g) => (
                <g key={g.label}>
                  <rect
                    x={g.x0}
                    y={barY(g.v0)}
                    width="22"
                    height={barH(g.v0)}
                    rx="2"
                    fill="#334155"
                  />
                  <rect
                    x={g.x0 + 26}
                    y={barY(g.v1)}
                    width="22"
                    height={barH(g.v1)}
                    rx="2"
                    fill="#8083FF"
                  />
                  <rect
                    x={g.x0 + 52}
                    y={barY(g.v2)}
                    width="22"
                    height={barH(g.v2)}
                    rx="2"
                    fill="#06B6D4"
                  />
                  <text x={g.x0 + 37} y="123" fill="#94A3B8" fontSize="10" textAnchor="middle">
                    {g.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-nv-border border-b">
                  <th className="text-nv-muted py-1.5 pe-2 text-start text-[11px] font-medium">
                    {t("colRegime")}
                  </th>
                  <th className="text-nv-muted px-1.5 py-1.5 text-end text-[11px] font-medium">
                    {t("colAuroc")}
                  </th>
                  <th className="text-nv-muted px-1.5 py-1.5 text-end text-[11px] font-medium">
                    {t("colSens")}
                  </th>
                  <th className="text-nv-muted px-1.5 py-1.5 text-end text-[11px] font-medium">
                    {t("colSpec")}
                  </th>
                  <th className="text-nv-muted px-1.5 py-1.5 text-end text-[11px] font-medium">
                    {t("colF1")}
                  </th>
                  <th className="text-nv-muted px-1.5 py-1.5 text-end text-[11px] font-medium">
                    {t("colEce")}
                  </th>
                  <th className="text-nv-muted py-1.5 ps-1.5 text-end text-[11px] font-medium">
                    {t("colDelta")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-nv-border divide-y">
                {regimes.map((row, idx) => {
                  const highlight = idx === 2;
                  return (
                    <tr key={row.regime} className={highlight ? "bg-nv-cyan-box/25" : ""}>
                      <td
                        className={`text-nv-fg py-2 pe-2 text-xs ${
                          highlight ? "font-semibold" : ""
                        }`}
                      >
                        {row.regime}
                      </td>
                      <td
                        className={`font-nv-mono px-1.5 py-2 text-end text-[11px] tabular-nums ${
                          highlight ? "text-nv-cyan" : "text-nv-fg"
                        }`}
                      >
                        {row.auroc.toFixed(3)}
                      </td>
                      <td
                        className={`font-nv-mono px-1.5 py-2 text-end text-[11px] tabular-nums ${
                          highlight ? "text-nv-cyan" : "text-nv-fg"
                        }`}
                      >
                        {row.sensitivity.toFixed(3)}
                      </td>
                      <td
                        className={`font-nv-mono px-1.5 py-2 text-end text-[11px] tabular-nums ${
                          highlight ? "text-nv-cyan" : "text-nv-fg"
                        }`}
                      >
                        {row.specificity.toFixed(3)}
                      </td>
                      <td
                        className={`font-nv-mono px-1.5 py-2 text-end text-[11px] tabular-nums ${
                          highlight ? "text-nv-cyan" : "text-nv-fg"
                        }`}
                      >
                        {row.f1.toFixed(3)}
                      </td>
                      <td className="font-nv-mono text-nv-emerald px-1.5 py-2 text-end text-[11px] tabular-nums">
                        {row.ece.toFixed(3)}
                      </td>
                      <td className="font-nv-mono text-nv-emerald py-2 ps-1.5 text-end text-[11px] tabular-nums">
                        {row.delta_auroc >= 0
                          ? `+${row.delta_auroc.toFixed(3)}`
                          : row.delta_auroc.toFixed(3)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </article>

        {/* Feature Provenance & ROC Preview */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3 lg:col-span-5">
          <header className="border-nv-border border-b pb-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("provenanceTitle")}
            </h2>
          </header>

          <div className="bg-nv-low border-nv-border rounded-[6px] border p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="bg-nv-panel border-nv-border flex flex-1 flex-col gap-1 rounded-[6px] border p-2">
                <span className="font-nv-mono text-nv-cyan text-[11px]">{t("bratsNode")}</span>
                <span className="bg-nv-indigo-box text-nv-on-indigo-box w-fit rounded-[4px] px-1.5 py-0.5 text-[10px]">
                  {t("synBadge")}
                </span>
              </div>
              <ArrowRight
                className="text-nv-cyan h-4 w-4 shrink-0 rtl:rotate-180"
                aria-hidden="true"
              />
              <div className="bg-nv-panel border-nv-border flex flex-1 flex-col gap-1 rounded-[6px] border p-2">
                <span className="font-nv-mono text-nv-fg text-[11px]">{t("tcgaNode")}</span>
                <span className="bg-nv-emerald-box text-nv-on-emerald-box w-fit rounded-[4px] px-1.5 py-0.5 text-[10px]">
                  {t("realBadge")}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-nv-imaging border-nv-border flex flex-1 flex-col justify-between gap-1 rounded-[6px] border p-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-nv-muted text-[11px]">{t("rocTitle")}</span>
              <span className="font-nv-mono text-nv-cyan text-[11px] tabular-nums">
                AUC = {(synBridge?.auroc ?? 0.914).toFixed(3)}
              </span>
            </div>
            <svg
              viewBox="0 0 360 150"
              className="h-36 w-full"
              role="img"
              aria-label={t("rocTitle")}
            >
              <line x1="36" y1="15" x2="340" y2="15" stroke="#1F2937" strokeWidth="1" />
              <line x1="36" y1="70" x2="340" y2="70" stroke="#1F2937" strokeWidth="1" />
              <line x1="36" y1="125" x2="340" y2="125" stroke="#334155" strokeWidth="1" />
              <line x1="36" y1="15" x2="36" y2="125" stroke="#334155" strokeWidth="1" />

              <text x="30" y="19" fill="#94A3B8" fontSize="9" textAnchor="end">
                1.0
              </text>
              <text x="30" y="74" fill="#94A3B8" fontSize="9" textAnchor="end">
                0.5
              </text>
              <text x="30" y="129" fill="#94A3B8" fontSize="9" textAnchor="end">
                0.0
              </text>

              <line
                x1="36"
                y1="125"
                x2="340"
                y2="15"
                stroke="#334155"
                strokeWidth="1.25"
                strokeDasharray="4 3"
              />
              {rocBasePoly ? (
                <polyline
                  fill="none"
                  stroke="#8083FF"
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                  points={rocBasePoly}
                />
              ) : null}
              {rocBridgePoly ? (
                <polyline fill="none" stroke="#06B6D4" strokeWidth="2.25" points={rocBridgePoly} />
              ) : null}
            </svg>
          </div>
        </article>
      </section>

      {/* 3. PER-CASE PREDICTION AUDIT TABLE */}
      <article className="bg-nv-panel border-nv-border flex flex-col gap-3 rounded-[8px] border p-3">
        <header className="border-nv-border flex flex-wrap items-center justify-between gap-3 border-b pb-2">
          <div className="flex items-center gap-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("auditTitle")}
            </h2>
            <span className="font-nv-mono text-nv-muted text-[11px]">{t("auditSub")}</span>
          </div>

          <div className="w-64">
            <label htmlFor="audit-search" className="sr-only">
              {t("filterLabel")}
            </label>
            <div className="relative flex items-center">
              <Search
                className="text-nv-muted pointer-events-none absolute start-2.5 h-3.5 w-3.5"
                aria-hidden="true"
              />
              <input
                id="audit-search"
                type="search"
                value={auditFilter}
                onChange={(e) => setAuditFilter(e.target.value)}
                placeholder={t("filterPlaceholder")}
                className="bg-nv-low border-nv-border text-nv-fg placeholder:text-nv-muted focus:border-nv-cyan w-full rounded-[6px] border py-1 ps-8 pe-2 text-xs focus:outline-none"
              />
            </div>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-nv-border border-b">
                <th className="text-nv-muted py-2 pe-3 text-start text-[11px] font-medium">
                  {t("colPatient")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colCohort")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colProvenance")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colPreds")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colBiopsy")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colVersion")}
                </th>
                <th className="text-nv-muted py-2 ps-2 text-end text-[11px] font-medium">
                  {t("colStatus")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-nv-border divide-y">
              {filteredCases.map((row) => {
                const isReal = row.provenance_tag.toLowerCase().includes("real");
                return (
                  <tr key={row.patient_id}>
                    <td className="font-nv-mono text-nv-fg py-2 pe-3 text-xs">{row.patient_id}</td>
                    <td className="text-nv-muted px-2 py-2 text-xs">{row.cohort}</td>
                    <td className="px-2 py-2">
                      <span
                        className={
                          isReal
                            ? "bg-nv-emerald-box text-nv-on-emerald-box rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap"
                            : "bg-nv-indigo-box text-nv-on-indigo-box rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap"
                        }
                      >
                        {row.provenance_tag}
                      </span>
                    </td>
                    <td className="font-nv-mono text-nv-cyan px-2 py-2 text-[11px] tabular-nums">
                      {row.predicted_summary}
                    </td>
                    <td className="font-nv-mono text-nv-fg px-2 py-2 text-[11px]">
                      {row.biopsy_reference}
                    </td>
                    <td className="font-nv-mono text-nv-muted px-2 py-2 text-[11px]">
                      {row.model_version}
                    </td>
                    <td className="py-2 ps-2 text-end">
                      <span className="bg-nv-amber-box text-nv-on-amber-box rounded-[4px] px-1.5 py-0.5 text-[11px] whitespace-nowrap">
                        {row.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
