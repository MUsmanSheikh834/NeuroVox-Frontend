"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertIcon, RefreshIcon, HomeIcon } from "@/lib/icons/icons";
import { logger } from "@/logger/logger";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Error boundary for anything rendered inside a locale. Runs with the root
 * layout — and therefore i18n and theming — still mounted.
 */
export default function LocaleError({ error, reset }: ErrorProps) {
  const t = useTranslations("error.globalError");

  useEffect(() => {
    logger.error(
      { message: error.message, stack: error.stack, digest: error.digest },
      "Application error"
    );
  }, [error]);

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <Card className="w-full max-w-lg">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10">
            <AlertIcon className="h-6 w-6 text-destructive" />
          </div>
          <CardTitle className="text-xl">{t("title")}</CardTitle>
        </CardHeader>

        <CardContent className="space-y-4">
          <p className="text-center text-sm text-muted-foreground">{t("subtitle")}</p>

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button onClick={reset} className="flex-1">
              <RefreshIcon className="me-2 h-4 w-4" />
              {t("tryAgainButton")}
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => window.location.assign("/")}
            >
              <HomeIcon className="me-2 h-4 w-4" />
              {t("goHomeButton")}
            </Button>
          </div>

          {process.env.NODE_ENV === "development" && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                {t("errorDetailsTitle")}
              </summary>
              <pre className="mt-2 max-h-40 overflow-auto rounded bg-muted p-2 text-xs">
                {error.message}
                {error.stack && `\n\n${error.stack}`}
              </pre>
            </details>
          )}

          {error.digest && (
            <p className="text-center text-xs text-muted-foreground">
              {t("errorIdLabel")} {error.digest}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
