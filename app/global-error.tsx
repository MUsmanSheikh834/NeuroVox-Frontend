"use client";

import { useEffect } from "react";
import { logger } from "@/logger/logger";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Last-resort error boundary — catches failures in the root layout itself.
 *
 * Because it *replaces* the root layout, none of the app's providers are
 * mounted here: no i18n, no theme, no design tokens. That is why the copy is
 * hardcoded English and the styles are inline. For recoverable errors inside a
 * page, `app/[locale]/error.tsx` runs instead and has the full app context.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    logger.error(
      { message: error.message, stack: error.stack, digest: error.digest },
      "Root layout error"
    );
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          display: "grid",
          placeItems: "center",
          minHeight: "100dvh",
          margin: 0,
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
          padding: "1rem",
        }}
      >
        <div>
          <h1 style={{ fontSize: "1.5rem", marginBottom: "0.5rem" }}>Something went wrong</h1>
          <p style={{ color: "#666", marginBottom: "1.5rem" }}>
            An unexpected error occurred while loading the application.
          </p>
          <button
            onClick={reset}
            style={{
              padding: "0.5rem 1.25rem",
              borderRadius: "0.375rem",
              border: "1px solid #ccc",
              background: "#111",
              color: "#fff",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ color: "#999", fontSize: "0.75rem", marginTop: "1.5rem" }}>
              Error ID: {error.digest}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
