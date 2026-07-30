"use client";

import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { OTPInput } from "@/components/ui/otp-input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { getAuthFlow, setAuthFlow } from "@/lib/auth/auth-flow";
import { authResolver, otpSchema, OTP_LENGTH, type OtpInput } from "@/lib/schemas/auth";
import { useVerifyOtp } from "@/server-states/hooks/use-auth-mutations";
import { apiErrorKey } from "@/server-states/error-message";
import { isApiError } from "@/server-states/errors";

const RESEND_COOLDOWN_SECONDS = 60;

export function OtpForm() {
  const t = useTranslations("auth.otp");
  const vt = useTranslations("auth.validation");
  const at = useTranslations("api");
  const router = useRouter();
  const verifyOtp = useVerifyOtp();
  const [countdown, setCountdown] = useState(0);

  const form = useForm<OtpInput>({
    resolver: authResolver<OtpInput>(otpSchema, vt),
    mode: "onSubmit",
    defaultValues: { code: "" },
  });

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  async function onSubmit({ code }: OtpInput) {
    try {
      const { resetToken } = await verifyOtp.mutateAsync(code);

      // Advance the flow so the middleware lets /reset through.
      setAuthFlow({ step: "reset-password", email: getAuthFlow()?.email, resetToken });

      toast.success(t("verifiedMessage"), { description: t("verifiedDescription") });
      router.push("/reset");
    } catch (error) {
      // A rejected code arrives as 401/403 or 422 depending on the backend; both
      // mean the same thing to the person typing it, and neither means their
      // session expired.
      const rejectedCode =
        isApiError(error) && (error.kind === "auth" || error.kind === "validation");
      const message = rejectedCode ? t("invalidCode") : at(apiErrorKey(error));

      form.setError("code", { message });
      toast.error(t("verificationFailed"), { description: message });
    }
  }

  function handleResendCode() {
    if (countdown > 0) return;

    setCountdown(RESEND_COOLDOWN_SECONDS);
    form.reset({ code: "" });
    toast.success(t("resendSuccess"), { description: t("resendSuccessDescription") });
  }

  const isSubmitting = form.formState.isSubmitting;

  // `useWatch` rather than `form.watch()`: the latter returns a fresh function
  // each render, which the React Compiler cannot memoize safely.
  const code = useWatch({ control: form.control, name: "code" });

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold md:text-3xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground md:text-base">{t("subtitle")}</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="code"
            render={({ field, fieldState }) => (
              <FormItem>
                <FormLabel className="block text-center">{t("codeLabel")}</FormLabel>
                <FormControl>
                  {/* OTPInput is a controlled group of boxes rather than a
                      single input, so it is driven through the field render
                      prop instead of spreading `field` onto an <input>. */}
                  <OTPInput
                    length={OTP_LENGTH}
                    value={field.value}
                    onChange={field.onChange}
                    onComplete={() => form.handleSubmit(onSubmit)()}
                    disabled={isSubmitting}
                    error={Boolean(fieldState.error)}
                    className="my-4"
                  />
                </FormControl>
                <FormMessage className="text-center" />
              </FormItem>
            )}
          />

          <Button
            type="submit"
            className="w-full"
            disabled={isSubmitting || code.length !== OTP_LENGTH}
          >
            {isSubmitting ? t("submittingButton") : t("submitButton")}
          </Button>
        </form>
      </Form>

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
