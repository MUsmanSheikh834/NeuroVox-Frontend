"use client";

import { type PropsWithChildren } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/providers/theme-provider";
import { FirebaseNotificationProvider } from "@/providers/firebase-notification-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { getQueryClient } from "@/server-states/query-client";

/**
 * Client-side provider stack.
 *
 * State lives in Zustand stores (`server-states/store/`), which need no provider — this
 * tree only wires up things that genuinely require React context.
 */
export default function Providers({ children }: PropsWithChildren) {
  // `getQueryClient` returns a per-request client on the server and a singleton
  // in the browser. It replaces the previous `useState` factory so that Server
  // Component prefetches and client queries share one cache — see
  // `server-states/query-client.ts`.
  const queryClient = getQueryClient();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider themes={["light", "dark", "ocean"]}>
        {/* Mounted once here rather than per component. Each nested provider
            starts its own delay timer and hover group, so per-instance
            providers make tooltips behave inconsistently across the app. */}
        <TooltipProvider delayDuration={200}>
          <FirebaseNotificationProvider autoRequest={false}>
            {children}
            <Toaster />
          </FirebaseNotificationProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
