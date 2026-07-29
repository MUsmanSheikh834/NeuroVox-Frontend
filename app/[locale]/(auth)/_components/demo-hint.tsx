"use client";

import { useTranslations } from "next-intl";
import { DEMO_CREDENTIALS } from "@/lib/auth/mock-auth";

/**
 * Spells out that the auth journey is mocked, and what the accepted values are.
 * Delete this along with `lib/auth/mock-auth.ts` once a real backend is wired.
 */
export function DemoHint() {
  const t = useTranslations("auth.demo");

  return (
    <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-xs text-muted-foreground">
      <p className="font-medium text-foreground">{t("title")}</p>
      <p className="mt-1">{t("description")}</p>
      <p className="mt-2 font-mono">
        {DEMO_CREDENTIALS.email} · {DEMO_CREDENTIALS.password} · OTP {DEMO_CREDENTIALS.otp}
      </p>
    </div>
  );
}
