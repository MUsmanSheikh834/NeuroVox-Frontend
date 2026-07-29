"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { clearAuthFlow } from "@/lib/auth/auth-flow";
import { DEMO_CREDENTIALS, mockResetPassword } from "@/lib/auth/mock-auth";
import { AuthField } from "../_components/auth-field";
import { DemoHint } from "../_components/demo-hint";

export default function ResetPage() {
  const t = useTranslations("auth.reset");
  const vt = useTranslations("auth.validation");
  const router = useRouter();

  const [password, setPassword] = useState(DEMO_CREDENTIALS.password);
  const [confirmPassword, setConfirmPassword] = useState(DEMO_CREDENTIALS.password);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordsMatch = password === confirmPassword;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!passwordsMatch) return;
    setIsSubmitting(true);

    try {
      await mockResetPassword(password);

      clearAuthFlow();
      toast.success(t("successMessage"));
      router.push("/login");
    } catch (error) {
      toast.error(t("error"), { description: (error as Error).message });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold md:text-3xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground md:text-base">{t("subtitle")}</p>
      </div>

      <DemoHint />

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          id="password"
          type="password"
          label={t("newPasswordLabel")}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={6}
          required
        />
        <AuthField
          id="confirmPassword"
          type="password"
          label={t("confirmPasswordLabel")}
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          autoComplete="new-password"
          minLength={6}
          required
          aria-invalid={!passwordsMatch}
        />

        {!passwordsMatch && <p className="text-sm text-destructive">{vt("passwordMismatch")}</p>}

        <Button type="submit" className="w-full" disabled={isSubmitting || !passwordsMatch}>
          {isSubmitting ? t("submittingButton") : t("submitButton")}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium underline transition-colors hover:text-primary">
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  );
}
