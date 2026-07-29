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
import { useLogin } from "@/hooks/use-auth-mutations";
import { authResolver, loginSchema, type LoginInput } from "@/lib/schemas/auth";
import { demoDefaults, DEMO_CREDENTIALS } from "@/lib/auth/mock-auth";
import { DemoHint } from "../_components/demo-hint";

export default function LoginPage() {
  const t = useTranslations("auth.login");
  const vt = useTranslations("auth.validation");
  const router = useRouter();
  const login = useLogin();

  const form = useForm<LoginInput>({
    resolver: authResolver<LoginInput>(loginSchema, vt),
    // Validate on blur rather than on every keystroke: shouting at someone
    // mid-way through typing an email address is noise, not help.
    mode: "onBlur",
    defaultValues: demoDefaults({
      email: DEMO_CREDENTIALS.email,
      password: DEMO_CREDENTIALS.password,
    }),
  });

  async function onSubmit(values: LoginInput) {
    try {
      await login.mutateAsync(values);
      toast.success(t("success"));
      router.push("/dashboard");
    } catch (error) {
      // Credential failures belong on the form, not only in a toast that
      // disappears — but the message is deliberately not tied to one field,
      // because saying which half was wrong helps an attacker enumerate.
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

          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("passwordLabel")}</FormLabel>
                <FormControl>
                  <Input type="password" autoComplete="current-password" {...field} />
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

      <div className="text-end">
        <Link
          href="/forgot"
          className="text-sm text-muted-foreground underline transition-colors hover:text-primary"
        >
          {t("forgotLink")}
        </Link>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        {t("noAccountText")}{" "}
        <Link href="/signup" className="font-medium underline transition-colors hover:text-primary">
          {t("signupLink")}
        </Link>
      </p>
    </div>
  );
}
