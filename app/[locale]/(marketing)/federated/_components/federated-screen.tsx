"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  Download,
  Info,
  Lock,
  Network,
  Server,
  ShieldCheck,
} from "@/lib/icons/icons";
import { triggerFileDownload } from "@/components/shared/download-helper";
import { useExportBundleMutation, useFederatedMonitor } from "@/server-states/hooks/use-neurovox";
import type { FederatedAlgorithm, FederatedPartition } from "@/server-states/services/neurovox";

export function FederatedScreen() {
  const t = useTranslations("neurovox.federated");
  const [algorithm, setAlgorithm] = useState<FederatedAlgorithm>("fedavg");
  const [partition, setPartition] = useState<FederatedPartition>("non-iid");
  const [numClients, setNumClients] = useState<number>(4);
  const [showCommOverlay, setShowCommOverlay] = useState(false);

  const flQuery = useFederatedMonitor({ algorithm, partition, numClients });
  const exportMutation = useExportBundleMutation();
  const fl = flQuery.data;

  const handleExportLogs = async () => {
    try {
      const res = await exportMutation.mutateAsync({
        format: "json",
        artifacts: ["federated"],
      });
      triggerFileDownload(res.filename, res.content_type, res.payload);
      toast.success(`Exported ${res.filename}`);
    } catch {
      toast.error("Failed to export Federated Learning logs.");
    }
  };

  // Map convergence curve to SVG coordinates
  const conv = fl?.convergence ?? [];
  const maxRound = fl?.total_rounds ?? 20;
  const maxComm = Math.max(fl?.total_transmitted_mb ?? 412.8, 1);
  const toX = (round: number) => Math.round(48 + (round / Math.max(maxRound, 1)) * 504);
  const diceToY = (d: number) => {
    const clamped = Math.max(0.55, Math.min(0.95, d));
    return Math.round(205 - ((clamped - 0.55) / 0.4) * 180);
  };
  const commToY = (mb: number) => Math.round(205 - (mb / maxComm) * 180);

  const centralPts = conv.map((p) => `${toX(p.round)},${diceToY(p.centralized)}`).join(" ");
  const fedPts = conv.map((p) => `${toX(p.round)},${diceToY(p.federated)}`).join(" ");
  const localPts = conv.map((p) => `${toX(p.round)},${diceToY(p.local_only)}`).join(" ");
  const commPts = conv.map((p) => `${toX(p.round)},${commToY(p.comm_mb)}`).join(" ");

  return (
    <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-3 p-4">
      <h1 className="sr-only">{t("srHeading")}</h1>

      {/* TOP FILTER BAR */}
      <section
        className="bg-nv-panel border-nv-border flex flex-wrap items-center justify-between gap-3 rounded-[8px] border px-3 py-2"
        aria-label="Federated learning experiment controls"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="algo-select" className="text-nv-muted text-[11px] whitespace-nowrap">
              {t("algorithmLabel")}
            </label>
            <div className="relative inline-flex items-center">
              <select
                id="algo-select"
                value={algorithm}
                onChange={(e) => setAlgorithm(e.target.value as FederatedAlgorithm)}
                className="bg-nv-low border-nv-border text-nv-fg font-nv-mono focus:border-nv-cyan cursor-pointer appearance-none rounded-[6px] border py-1 ps-2.5 pe-7 text-xs focus:outline-none"
              >
                <option value="fedavg">FedAvg</option>
                <option value="fedprox">FedProx (μ=0.01)</option>
              </select>
              <ChevronDown
                className="text-nv-muted pointer-events-none absolute end-2 h-3.5 w-3.5"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="bg-nv-border hidden h-4 w-px sm:block" />

          <div className="flex items-center gap-2">
            <label
              htmlFor="partition-select"
              className="text-nv-muted text-[11px] whitespace-nowrap"
            >
              {t("partitionLabel")}
            </label>
            <div className="relative inline-flex items-center">
              <select
                id="partition-select"
                value={partition}
                onChange={(e) => setPartition(e.target.value as FederatedPartition)}
                className="bg-nv-low border-nv-border text-nv-fg font-nv-mono focus:border-nv-cyan cursor-pointer appearance-none rounded-[6px] border py-1 ps-2.5 pe-7 text-xs focus:outline-none"
              >
                <option value="non-iid">Non-IID Institutional</option>
                <option value="iid">IID Uniform</option>
              </select>
              <ChevronDown
                className="text-nv-muted pointer-events-none absolute end-2 h-3.5 w-3.5"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="bg-nv-border hidden h-4 w-px sm:block" />

          <div className="flex items-center gap-2">
            <label
              htmlFor="client-count-select"
              className="text-nv-muted text-[11px] whitespace-nowrap"
            >
              {t("clientCountLabel")}
            </label>
            <div className="relative inline-flex items-center">
              <select
                id="client-count-select"
                value={numClients}
                onChange={(e) => setNumClients(Number(e.target.value))}
                className="bg-nv-low border-nv-border text-nv-fg font-nv-mono focus:border-nv-cyan cursor-pointer appearance-none rounded-[6px] border py-1 ps-2.5 pe-7 text-xs focus:outline-none"
              >
                <option value={4}>4 Clients</option>
                <option value={8}>8 Clients</option>
              </select>
              <ChevronDown
                className="text-nv-muted pointer-events-none absolute end-2 h-3.5 w-3.5"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={exportMutation.isPending}
          onClick={handleExportLogs}
          className="bg-nv-high text-nv-fg border-nv-border hover:bg-nv-highest inline-flex items-center justify-center gap-2 rounded-[6px] border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors duration-100"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t("exportLogs")}</span>
        </button>
      </section>

      {/* 1. TOP KPI ROW */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 md:grid-cols-2 lg:grid-cols-4"
        aria-label="Federated learning key metrics"
      >
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-2 rounded-[8px] border p-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-nv-muted text-[11px]">{t("kpiGlobalDice")}</h2>
            <Network className="text-nv-cyan h-4 w-4" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-nv-mono text-nv-fg text-2xl font-semibold tabular-nums">
              {(fl?.global_dice ?? 0.892).toFixed(3)}
            </span>
            <span className="font-nv-mono bg-nv-amber-box text-nv-on-amber-box rounded-[4px] px-1.5 py-0.5 text-[11px] tabular-nums">
              {(fl?.dice_delta ?? -0.011).toFixed(3)} vs. Central
            </span>
          </div>
          <p className="text-nv-muted text-xs">
            Centralized baseline: {(fl?.centralized_dice ?? 0.903).toFixed(3)}
          </p>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-2 rounded-[8px] border p-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-nv-muted text-[11px]">{t("kpiRounds")}</h2>
            <CheckCircle2 className="text-nv-emerald h-4 w-4" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-nv-mono text-nv-fg text-xl font-semibold tabular-nums">
              Round {fl?.current_round ?? 20} / {fl?.total_rounds ?? 20}
            </span>
            <span className="bg-nv-emerald-box text-nv-on-emerald-box rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium">
              {t("convergedBadge")}
            </span>
          </div>
          <p className="text-nv-muted text-xs">
            {fl?.local_epochs ?? 3} local epochs / round · 100% quorum
          </p>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-2 rounded-[8px] border p-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-nv-muted text-[11px]">{t("kpiBytes")}</h2>
            <ArrowUpDown className="text-nv-indigo h-4 w-4" aria-hidden="true" />
          </header>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-nv-mono text-nv-fg text-2xl font-semibold tabular-nums">
              {(fl?.total_transmitted_mb ?? 412.8).toFixed(1)}{" "}
              <span className="text-nv-muted text-xs">MB</span>
            </span>
            <span className="font-nv-mono bg-nv-indigo-box text-nv-on-indigo-box rounded-[4px] px-1.5 py-0.5 text-[11px]">
              {t("upDownBadge")}
            </span>
          </div>
          <p className="text-nv-muted text-xs">
            Across all {fl?.num_clients ?? numClients} simulated clients
          </p>
        </article>

        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-2 rounded-[8px] border p-3">
          <header className="flex items-center justify-between gap-2">
            <h2 className="text-nv-muted text-[11px]">{t("kpiPrivacy")}</h2>
            <ShieldCheck className="text-nv-emerald h-4 w-4" aria-hidden="true" />
          </header>
          <span className="text-nv-fg text-[13px] font-semibold">
            {fl?.privacy_status ?? "Raw Data Local · Standard FedAvg"}
          </span>
          <div className="bg-nv-high border-nv-border w-fit rounded-[4px] border px-1.5 py-0.5">
            <span className="font-nv-mono text-nv-muted text-[11px]">
              {fl?.privacy_detail ?? "No DP Noise · Weights Only"}
            </span>
          </div>
        </article>
      </section>

      {/* 2 & 3. MAIN 2-COLUMN SECTION */}
      <section
        className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-2"
        aria-label="Hospital client topology and convergence curves"
      >
        {/* Simulated Hospital Client Topology */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3">
          <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("topologyTitle")}
            </h2>
            <span className="font-nv-mono bg-nv-cyan-box text-nv-on-cyan-box rounded-[4px] px-1.5 py-0.5 text-[11px]">
              {t("grpcBadge")}
            </span>
          </header>

          <div className="bg-nv-low border-nv-border flex flex-col gap-2.5 rounded-[6px] border p-3">
            <div className="flex justify-center">
              <div className="bg-nv-high border-nv-cyan flex items-center gap-2 rounded-[6px] border px-3 py-1.5">
                <Server className="text-nv-cyan h-4 w-4" aria-hidden="true" />
                <span className="text-nv-fg text-xs font-semibold">{t("globalServer")}</span>
                <span className="font-nv-mono text-nv-cyan text-[11px]">
                  {algorithm === "fedprox" ? "Flower FedProx" : "Flower FedAvg"}
                </span>
              </div>
            </div>

            <svg viewBox="0 0 600 24" className="h-6 w-full" aria-hidden="true">
              <line x1="300" y1="0" x2="300" y2="12" stroke="#334155" strokeWidth="1.5" />
              <line x1="150" y1="12" x2="450" y2="12" stroke="#334155" strokeWidth="1.5" />
              <line
                x1="150"
                y1="12"
                x2="150"
                y2="24"
                stroke="#06B6D4"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
              <line
                x1="450"
                y1="12"
                x2="450"
                y2="24"
                stroke="#06B6D4"
                strokeWidth="1.5"
                strokeDasharray="3 2"
              />
            </svg>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {(fl?.clients ?? []).slice(0, 4).map((client) => (
                <div
                  key={client.client_id}
                  className="bg-nv-panel border-nv-border flex flex-col gap-1.5 rounded-[6px] border p-2.5"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-nv-fg text-[13px] font-semibold">{client.name}</span>
                    <span className="font-nv-mono text-nv-cyan text-[11px] tabular-nums">
                      Dice {client.local_dice.toFixed(3)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
                      {client.samples} patients
                    </span>
                    <span className="font-nv-mono text-nv-muted text-[11px]">
                      {client.skew_note}
                    </span>
                  </div>
                  <div className="bg-nv-highest flex h-1.5 w-full overflow-hidden rounded-full">
                    <div
                      className="bg-nv-cyan h-full"
                      style={{ width: `${client.distribution[0] ?? 40}%` }}
                    />
                    <div
                      className="bg-nv-indigo h-full"
                      style={{ width: `${client.distribution[1] ?? 35}%` }}
                    />
                    <div
                      className="bg-nv-amber h-full"
                      style={{ width: `${client.distribution[2] ?? 25}%` }}
                    />
                  </div>
                  <div className="text-nv-emerald inline-flex items-center gap-1 pt-0.5">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span className="text-[11px] font-medium">{t("rawNeverLeaves")}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </article>

        {/* Convergence Comparison Chart */}
        <article className="bg-nv-panel border-nv-border flex flex-col justify-between gap-3 rounded-[8px] border p-3">
          <header className="border-nv-border flex items-center justify-between gap-2 border-b pb-2">
            <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
              {t("convergenceTitle")}
            </h2>
            <div className="inline-flex shrink-0 items-center gap-2">
              <span className="text-nv-muted text-[11px] whitespace-nowrap">{t("commToggle")}</span>
              <button
                type="button"
                role="switch"
                aria-checked={showCommOverlay}
                aria-label={t("commToggle")}
                onClick={() => setShowCommOverlay((v) => !v)}
                className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-100 ${
                  showCommOverlay ? "bg-nv-cyan" : "bg-nv-highest border-nv-outline border"
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full transition-transform duration-100 ${
                    showCommOverlay
                      ? "bg-nv-on-cyan translate-x-3.5 rtl:-translate-x-3.5"
                      : "bg-nv-muted translate-x-0.5 rtl:-translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-nv-muted inline-flex items-center gap-1.5 text-[11px]">
                <span className="border-nv-fg w-3 border-b border-dashed" />
                {t("legendCentral")}
              </span>
              <span className="text-nv-cyan inline-flex items-center gap-1.5 text-[11px]">
                <span className="bg-nv-cyan h-0.5 w-3" />
                {t("legendFed")}
              </span>
              <span className="text-nv-indigo inline-flex items-center gap-1.5 text-[11px]">
                <span className="bg-nv-indigo h-0.5 w-3" />
                {t("legendLocal")}
              </span>
            </div>
            {showCommOverlay ? (
              <span className="font-nv-mono text-nv-amber text-[11px]">--- Comm. MB</span>
            ) : null}
          </div>

          <div className="bg-nv-imaging border-nv-border flex flex-1 flex-col justify-center rounded-[6px] border p-2">
            <svg
              viewBox="0 0 600 238"
              className="h-56 w-full"
              role="img"
              aria-label={t("convergenceTitle")}
            >
              <line x1="48" y1="25" x2="552" y2="25" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="70" x2="552" y2="70" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="115" x2="552" y2="115" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="160" x2="552" y2="160" stroke="#1F2937" strokeWidth="1" />
              <line x1="48" y1="205" x2="552" y2="205" stroke="#334155" strokeWidth="1" />

              <text x="40" y="29" fill="#94A3B8" fontSize="10" textAnchor="end">
                0.95
              </text>
              <text x="40" y="74" fill="#94A3B8" fontSize="10" textAnchor="end">
                0.85
              </text>
              <text x="40" y="119" fill="#94A3B8" fontSize="10" textAnchor="end">
                0.75
              </text>
              <text x="40" y="164" fill="#94A3B8" fontSize="10" textAnchor="end">
                0.65
              </text>
              <text x="40" y="209" fill="#94A3B8" fontSize="10" textAnchor="end">
                0.55
              </text>

              {[0, 5, 10, 15, 20].map((r) => (
                <text key={r} x={toX(r)} y="224" fill="#94A3B8" fontSize="10" textAnchor="middle">
                  R{r}
                </text>
              ))}

              {centralPts ? (
                <polyline
                  fill="none"
                  stroke="#F1F5F9"
                  strokeWidth="1.75"
                  strokeDasharray="5 3"
                  points={centralPts}
                />
              ) : null}
              {fedPts ? (
                <polyline fill="none" stroke="#06B6D4" strokeWidth="2.5" points={fedPts} />
              ) : null}
              {localPts ? (
                <polyline fill="none" stroke="#8083FF" strokeWidth="1.75" points={localPts} />
              ) : null}
              {showCommOverlay && commPts ? (
                <polyline
                  fill="none"
                  stroke="#F59E0B"
                  strokeWidth="1.75"
                  strokeDasharray="3 3"
                  points={commPts}
                />
              ) : null}
            </svg>
          </div>

          <footer className="border-nv-border flex items-center justify-between gap-2 border-t pt-1.5">
            <span className="font-nv-mono text-nv-muted text-[11px] tabular-nums">
              Matched budget: 60 total epochs · 3D patch training
            </span>
            <span className="font-nv-mono text-nv-cyan text-[11px] tabular-nums">
              Gap to Central: {(((fl?.dice_delta ?? -0.011) / 0.903) * 100).toFixed(1)}%
            </span>
          </footer>
        </article>
      </section>

      {/* 4. PER-CLIENT PERFORMANCE & ROUND AUDIT TABLE */}
      <article className="bg-nv-panel border-nv-border flex flex-col gap-3 rounded-[8px] border p-3">
        <header className="border-nv-border flex flex-wrap items-center justify-between gap-2 border-b pb-2">
          <h2 className="font-nv-display text-nv-fg text-[15px] font-semibold">
            {t("auditTableTitle")}
          </h2>
          <span className="font-nv-mono text-nv-muted text-[11px]">{t("roundFinalBadge")}</span>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className="border-nv-border border-b">
                <th className="text-nv-muted py-2 pe-3 text-start text-[11px] font-medium">
                  {t("colClient")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-start text-[11px] font-medium">
                  {t("colSplit")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                  {t("colSamples")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                  {t("colEpochs")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                  {t("colParticipation")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                  {t("colLocalDice")}
                </th>
                <th className="text-nv-muted px-2 py-2 text-end text-[11px] font-medium">
                  {t("colHd95")}
                </th>
                <th className="text-nv-muted py-2 ps-2 text-end text-[11px] font-medium">
                  {t("colBytesSent")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-nv-border divide-y">
              {(fl?.clients ?? []).map((client) => (
                <tr key={client.client_id}>
                  <td className="font-nv-mono text-nv-fg py-2 pe-3 text-xs">{client.client_id}</td>
                  <td className="text-nv-muted px-2 py-2 text-xs">{client.split_label}</td>
                  <td className="font-nv-mono text-nv-fg px-2 py-2 text-end text-xs tabular-nums">
                    {client.samples}
                  </td>
                  <td className="font-nv-mono text-nv-muted px-2 py-2 text-end text-xs tabular-nums">
                    {client.local_epochs} / round
                  </td>
                  <td className="font-nv-mono text-nv-emerald px-2 py-2 text-end text-xs tabular-nums">
                    {client.participation_pct}%
                  </td>
                  <td className="font-nv-mono text-nv-cyan px-2 py-2 text-end text-xs tabular-nums">
                    {client.local_dice.toFixed(3)}
                  </td>
                  <td className="font-nv-mono text-nv-fg px-2 py-2 text-end text-xs tabular-nums">
                    {client.hd95_mm.toFixed(1)}
                  </td>
                  <td className="font-nv-mono text-nv-muted py-2 ps-2 text-end text-xs tabular-nums">
                    {client.bytes_sent_mb.toFixed(1)} MB
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="border-nv-border flex items-start gap-2 border-t pt-2">
          <Info className="text-nv-emerald mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="text-nv-muted text-xs leading-relaxed">{fl?.threat_model ?? ""}</p>
        </footer>
      </article>
    </div>
  );
}
