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
import { useSignup } from "@/server-states/hooks/use-auth-mutations";
import {
  authResolver,
  signupSchema,
  PASSWORD_MIN_LENGTH,
  type SignupInput,
} from "@/lib/schemas/auth";
import { apiErrorKey } from "@/server-states/error-message";

export function SignupForm() {
  const t = useTranslations("auth.signup");
  const vt = useTranslations("auth.validation");
  const at = useTranslations("api");
  const router = useRouter();
  const signup = useSignup();

  const form = useForm<SignupInput>({
    resolver: authResolver<SignupInput>(signupSchema, vt),
    mode: "onBlur",
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: SignupInput) {
    try {
      await signup.mutateAsync(values);
      toast.success(t("success"), { description: t("successDescription") });
      router.push("/dashboard");
    } catch (error) {
      const message = at(apiErrorKey(error));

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
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("nameLabel")}</FormLabel>
                <FormControl>
                  <Input type="text" autoComplete="name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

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
                  <Input type="password" autoComplete="new-password" {...field} />
                </FormControl>
                {/* Stating the rule up front beats revealing it only on failure. */}
                <FormDescription>
                  {vt("passwordTooShort", { min: PASSWORD_MIN_LENGTH })}
                </FormDescription>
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
        {t("hasAccountText")}{" "}
        <Link href="/login" className="font-medium underline transition-colors hover:text-primary">
          {t("loginLink")}
        </Link>
      </p>
    </div>
  );
}
