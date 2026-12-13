import type { PropsWithChildren } from "react";
import { setRequestLocale } from "next-intl/server";
import { NeuroVoxHeader } from "@/components/layout/neurovox-header";
import { MAIN_CONTENT_ID } from "@/components/layout/skip-link";
import { UploadNiftiModal } from "@/components/shared/upload-nifti-modal";

type Props = PropsWithChildren<{ params: Promise<{ locale: string }> }>;

/** NeuroVox 6-screen radiology workstation shell. */
export default async function WorkstationLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className="bg-nv-surface text-nv-fg font-nv-body grid min-h-dvh w-full grid-rows-[52px_1fr]">
      <NeuroVoxHeader />
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="min-h-0 min-w-0 focus:outline-none">
        {children}
      </main>
      <UploadNiftiModal />
    </div>
  );
}
