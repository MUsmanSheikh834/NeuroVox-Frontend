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
import { useLogin } from "@/server-states/hooks/use-auth-mutations";
import { authResolver, loginSchema, type LoginInput } from "@/lib/schemas/auth";
import { apiErrorKey } from "@/server-states/error-message";
import { isApiError } from "@/server-states/errors";

export function LoginForm() {
  const t = useTranslations("auth.login");
  const vt = useTranslations("auth.validation");
  const at = useTranslations("api");
  const router = useRouter();
  const login = useLogin();

  const form = useForm<LoginInput>({
    resolver: authResolver<LoginInput>(loginSchema, vt),
    // Validate on blur rather than on every keystroke: shouting at someone
    // mid-way through typing an email address is noise, not help.
    mode: "onBlur",
    // Every field is listed, even though all are empty: react-hook-form treats a
    // field missing from `defaultValues` as uncontrolled, and React warns the
    // first time it receives a value.
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginInput) {
    try {
      await login.mutateAsync(values);
      toast.success(t("success"));
      router.push("/dashboard");
    } catch (error) {
      // A 401 here means the credentials were wrong — not, as it would on any
      // other endpoint, that a session expired. So this page overrides the
      // generic `auth` message rather than telling someone signing in to sign in.
      const message =
        isApiError(error) && error.kind === "auth"
          ? t("invalidCredentials")
          : at(apiErrorKey(error));

      // Failures belong on the form, not only in a toast that disappears — but
      // the message is deliberately not tied to one field, because saying which
      // half was wrong helps an attacker enumerate accounts.
      form.setError("root", { message });
      toast.error(t("error"), { description: message });
    }
  }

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
