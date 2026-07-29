"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { OTPInput } from "@/components/ui/otp-input";
import { getAuthFlow, setAuthFlow } from "@/lib/auth/auth-flow";
import { DEMO_CREDENTIALS, mockVerifyOtp } from "@/lib/auth/mock-auth";
import { DemoHint } from "../_components/demo-hint";

const OTP_LENGTH = DEMO_CREDENTIALS.otp.length;
const RESEND_COOLDOWN_SECONDS = 60;

export default function OtpPage() {
  const t = useTranslations("auth.otp");
  const router = useRouter();

  // Pre-filled with the code the mock accepts.
  const [otpCode, setOtpCode] = useState(DEMO_CREDENTIALS.otp);
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  async function handleVerify(code: string) {
    if (code.length !== OTP_LENGTH) return;

    setIsVerifying(true);
    setHasError(false);

    try {
      const { resetToken } = await mockVerifyOtp(code);

      // Advance the flow so the middleware lets /reset through.
      setAuthFlow({ step: "reset-password", email: getAuthFlow()?.email, resetToken });

      toast.success(t("verifiedMessage"), { description: t("verifiedDescription") });
      router.push("/reset");
    } catch (error) {
      setHasError(true);
      toast.error(t("verificationFailed"), { description: (error as Error).message });
    } finally {
      setIsVerifying(false);
    }
  }

  async function handleResendCode() {
    if (countdown > 0) return;

    setCountdown(RESEND_COOLDOWN_SECONDS);
    setOtpCode("");
    setHasError(false);
    toast.success(t("resendSuccess"), { description: t("resendSuccessDescription") });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold md:text-3xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground md:text-base">{t("subtitle")}</p>
      </div>

      <DemoHint />

      <div className="space-y-4">
        <label className="block text-center text-sm font-medium">{t("codeLabel")}</label>

        <OTPInput
          length={OTP_LENGTH}
          value={otpCode}
          onChange={(value) => {
            setOtpCode(value);
            setHasError(false);
          }}
          onComplete={handleVerify}
          disabled={isVerifying}
          error={hasError}
          className="my-4"
        />

        <Button
          type="button"
          className="w-full"
          onClick={() => handleVerify(otpCode)}
          disabled={isVerifying || otpCode.length !== OTP_LENGTH}
        >
          {isVerifying ? t("submittingButton") : t("submitButton")}
        </Button>
      </div>

      <div className="space-y-2 text-center text-sm text-muted-foreground">
        <p>
          {t("resendText")}{" "}
          <button
            type="button"
            onClick={handleResendCode}
            disabled={countdown > 0}
            className="text-primary underline transition-colors hover:text-primary/80 disabled:opacity-50"
          >
            {countdown > 0 ? countdown : t("resendButton")}
          </button>
        </p>
        <p>
          <Link href="/login" className="underline transition-colors hover:text-primary">
            {t("backToLogin")}
          </Link>
        </p>
      </div>
    </div>
  );
}
