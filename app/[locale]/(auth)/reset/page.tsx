"use client";

import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { clearAuthFlow, getAuthFlow } from "@/lib/auth/auth-flow";
import {
  authResolver,
  resetSchema,
  PASSWORD_MIN_LENGTH,
  type ResetInput,
} from "@/lib/schemas/auth";
import { useResetPassword } from "@/hooks/use-auth-mutations";
import { demoDefaults, DEMO_CREDENTIALS } from "@/lib/auth/mock-auth";
import { DemoHint } from "../_components/demo-hint";

export default function ResetPage() {
  const t = useTranslations("auth.reset");
  const vt = useTranslations("auth.validation");
  const router = useRouter();
  const resetPassword = useResetPassword();

  const form = useForm<ResetInput>({
    resolver: authResolver<ResetInput>(resetSchema, vt),
    mode: "onBlur",
    defaultValues: demoDefaults({
      password: DEMO_CREDENTIALS.password,
      confirmPassword: DEMO_CREDENTIALS.password,
    }),
  });

  async function onSubmit({ password }: ResetInput) {
    try {
      await resetPassword.mutateAsync({ password, resetToken: getAuthFlow()?.resetToken });

      clearAuthFlow();
      toast.success(t("successMessage"));
      router.push("/login");
    } catch (error) {
      form.setError("root", { message: (error as Error).message });
      toast.error(t("error"), { description: (error as Error).message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-bold md:text-3xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground md:text-base">{t("subtitle")}</p>
      </div>

      <DemoHint />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("newPasswordLabel")}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
                <FormDescription>
                  {vt("passwordTooShort", { min: PASSWORD_MIN_LENGTH })}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("confirmPasswordLabel")}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
                {/* The mismatch check is attached to this field in the schema,
                    so it renders here rather than as a detached line. */}
                <FormMessage />
              </FormItem>
            )}
          />

          {form.formState.errors.root && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {form.formState.errors.root.message}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? t("submittingButton") : t("submitButton")}
          </Button>
        </form>
      </Form>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/login" className="font-medium underline transition-colors hover:text-primary">
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  );
}
