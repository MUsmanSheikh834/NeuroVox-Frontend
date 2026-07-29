"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { GoogleLogin } from "@react-oauth/google";
import { toast } from "sonner";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useSignup, useGoogleAuth } from "@/hooks/use-auth-mutations";
import { DEMO_CREDENTIALS } from "@/lib/auth/mock-auth";
import { AuthField } from "../_components/auth-field";
import { DemoHint } from "../_components/demo-hint";

export default function SignupPage() {
  const t = useTranslations("auth.signup");
  const router = useRouter();

  const signup = useSignup();
  const googleAuth = useGoogleAuth();
  const isBusy = signup.isPending || googleAuth.isPending;

  const [name, setName] = useState(DEMO_CREDENTIALS.name);
  const [email, setEmail] = useState(DEMO_CREDENTIALS.email);
  const [password, setPassword] = useState(DEMO_CREDENTIALS.password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      await signup.mutateAsync({ name, email, password });
      toast.success(t("success"), { description: t("successDescription") });
      router.push("/dashboard");
    } catch (error) {
      toast.error(t("error"), { description: (error as Error).message });
    }
  }

  async function handleGoogleSuccess() {
    try {
      await googleAuth.mutateAsync();
      toast.success(t("success"));
      router.push("/dashboard");
    } catch (error) {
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

      <div className="flex w-full justify-center">
        <GoogleLogin
          onSuccess={handleGoogleSuccess}
          onError={() => toast.error(t("error"))}
          size="large"
        />
      </div>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-background px-2 text-muted-foreground">{t("orContinueWith")}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField
          id="name"
          type="text"
          label={t("nameLabel")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          required
        />
        <AuthField
          id="email"
          type="email"
          label={t("emailLabel")}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          autoComplete="email"
          required
        />
        <AuthField
          id="password"
          type="password"
          label={t("passwordLabel")}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
          minLength={6}
          required
        />

        <Button type="submit" className="w-full" disabled={isBusy}>
          {signup.isPending ? t("submittingButton") : t("submitButton")}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {t("hasAccountText")}{" "}
        <Link href="/login" className="font-medium underline transition-colors hover:text-primary">
          {t("loginLink")}
        </Link>
      </p>
    </div>
  );
}
