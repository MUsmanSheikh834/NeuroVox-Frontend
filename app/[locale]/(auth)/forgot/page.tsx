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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { setAuthFlow } from "@/lib/auth/auth-flow";
import { authResolver, forgotSchema, type ForgotInput } from "@/lib/schemas/auth";
import { useRequestPasswordReset } from "@/hooks/use-auth-mutations";
import { demoDefaults, DEMO_CREDENTIALS } from "@/lib/auth/mock-auth";
import { DemoHint } from "../_components/demo-hint";

export default function ForgotPage() {
  const t = useTranslations("auth.forgot");
  const vt = useTranslations("auth.validation");
  const router = useRouter();
  const requestReset = useRequestPasswordReset();

  const form = useForm<ForgotInput>({
    resolver: authResolver<ForgotInput>(forgotSchema, vt),
    mode: "onBlur",
    defaultValues: demoDefaults({ email: DEMO_CREDENTIALS.email }),
  });

  async function onSubmit({ email }: ForgotInput) {
    try {
      await requestReset.mutateAsync(email);

      // Unlock /otp for this browser and remember who is resetting.
      setAuthFlow({ step: "awaiting-otp", email });

      toast.success(t("successMessage"));
      router.push("/otp");
    } catch (error) {
      form.setError("root", { message: (error as Error).message });
      toast.error(t("error"), { description: (error as Error).message });
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-xl font-bold md:text-2xl lg:text-3xl">{t("title")}</h1>
        <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
      </div>

      <DemoHint />

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("emailLabel")}</FormLabel>
                <FormControl>
                  <Input type="email" autoComplete="email" {...field} />
                </FormControl>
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
        <Link href="/login" className="underline transition-colors hover:text-primary">
          {t("backToLogin")}
        </Link>
      </p>
    </div>
  );
}
