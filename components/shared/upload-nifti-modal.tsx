"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Upload, X } from "@/lib/icons/icons";
import { useUploadNiftiMutation } from "@/server-states/hooks/use-neurovox";
import type { MriModality } from "@/server-states/services/neurovox";
import { useUploadModalOpen, useWorkspaceStore } from "@/server-states/store/workspace-store";
import { isApiError } from "@/server-states/errors";

export function UploadNiftiModal() {
  const t = useTranslations("neurovox.uploadDialog");
  const isOpen = useUploadModalOpen();
  const setOpen = useWorkspaceStore((s) => s.setUploadModalOpen);
  const setActiveCase = useWorkspaceStore((s) => s.setActiveCase);
  const setActiveModality = useWorkspaceStore((s) => s.setActiveModality);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [cohort, setCohort] = useState("BraTS");
  const [modality, setModality] = useState<MriModality>("FLAIR");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const uploadMutation = useUploadNiftiMutation();

  if (!isOpen) return null;

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFile) {
      setErrorMsg("Please select a .nii or .nii.gz volumetric scan.");
      return;
    }
    setErrorMsg(null);
    try {
      const created = await uploadMutation.mutateAsync({
        file: selectedFile,
        cohort,
        modality,
      });
      setActiveCase(created.case_id, created.provenance);
      setActiveModality(modality);
      toast.success(`${t("successToast")} (${created.case_id})`);
      setSelectedFile(null);
      setOpen(false);
    } catch (err: unknown) {
      const msg = isApiError(err) ? err.message : "Failed to ingest NIfTI volume.";
      setErrorMsg(msg);
      toast.error(msg);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="nifti-upload-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="bg-nv-panel border-nv-border text-nv-fg w-full max-w-md rounded-lg border p-5">
        <div className="border-nv-border flex items-center justify-between border-b pb-3">
          <h2 id="nifti-upload-title" className="font-nv-display text-[15px] font-semibold">
            {t("title")}
          </h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("cancel")}
            className="text-nv-muted hover:text-nv-fg hover:bg-nv-high inline-flex h-7 w-7 items-center justify-center rounded"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="font-nv-body text-nv-muted mt-3 text-xs leading-relaxed">
          {t("description")}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="nifti-file-input"
              className="font-nv-body text-nv-fg text-xs font-medium"
            >
              {t("fileLabel")}
            </label>
            <input
              id="nifti-file-input"
              type="file"
              accept=".nii,.nii.gz,.gz"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="bg-nv-low border-nv-border text-nv-fg file:bg-nv-cyan-box file:text-nv-on-cyan-box w-full rounded border px-2.5 py-1.5 text-xs file:me-3 file:rounded file:border-0 file:px-2.5 file:py-1 file:text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label
                htmlFor="nifti-cohort-select"
                className="font-nv-body text-nv-fg text-xs font-medium"
              >
                {t("cohortLabel")}
              </label>
              <select
                id="nifti-cohort-select"
                value={cohort}
                onChange={(e) => setCohort(e.target.value)}
                className="bg-nv-low border-nv-border text-nv-fg font-nv-mono rounded border px-2.5 py-1.5 text-xs"
              >
                <option value="BraTS">BraTS</option>
                <option value="TCGA-GBM">TCGA-GBM</option>
                <option value="UCSF-PDGM">UCSF-PDGM</option>
                <option value="User Upload">User Upload</option>
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="nifti-modality-select"
                className="font-nv-body text-nv-fg text-xs font-medium"
              >
                {t("modalityLabel")}
              </label>
              <select
                id="nifti-modality-select"
                value={modality}
                onChange={(e) => setModality(e.target.value as MriModality)}
                className="bg-nv-low border-nv-border text-nv-fg font-nv-mono rounded border px-2.5 py-1.5 text-xs"
              >
                <option value="FLAIR">FLAIR</option>
                <option value="T1ce">T1ce</option>
                <option value="T1">T1</option>
                <option value="T2">T2</option>
              </select>
            </div>
          </div>

          {errorMsg ? (
            <p
              role="alert"
              className="bg-nv-rose-box border-nv-rose text-nv-on-rose-box rounded border px-3 py-1.5 text-xs"
            >
              {errorMsg}
            </p>
          ) : null}

          <div className="border-nv-border mt-2 flex items-center justify-end gap-2 border-t pt-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="bg-nv-high border-nv-border text-nv-fg hover:bg-nv-highest rounded border px-3 py-1.5 text-xs font-medium"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={uploadMutation.isPending}
              className="bg-nv-cyan text-nv-on-cyan hover:bg-nv-on-cyan-box inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadMutation.isPending ? t("submitting") : t("submit")}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
