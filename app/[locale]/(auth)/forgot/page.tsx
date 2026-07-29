"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { setAuthFlow } from "@/lib/auth/auth-flow";
import { DEMO_CREDENTIALS, mockRequestPasswordReset } from "@/lib/auth/mock-auth";
import { AuthField } from "../_components/auth-field";
import { DemoHint } from "../_components/demo-hint";

export default function ForgotPage() {
  const t = useTranslations("auth.forgot");
  const router = useRouter();

  const [email, setEmail] = useState(DEMO_CREDENTIALS.email);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);

    try {
      await mockRequestPasswordReset(email);

      // Unlock /otp for this browser and remember who is resetting.
      setAuthFlow({ step: "awaiting-otp", email });

      toast.success(t("successMessage"));
      router.push("/otp");
    } catch (error) {
      toast.error(t("error"), { description: (error as Error).message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold md:text-2xl lg:text-3xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <DemoHint />

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          id="email"
          type="email"
          label={t("emailLabel")}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />

        <Button type="submit" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t("submittingButton") : t("submitButton")}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="underline transition-colors hover:text-primary">
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  );
}
