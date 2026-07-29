"use client";

import { type PropsWithChildren, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { ThemeProvider } from "@/providers/theme-provider";
import { FirebaseNotificationProvider } from "@/providers/firebase-notification-provider";
import { GlobalLoadingProvider } from "@/contexts/global-loading-context";
import GlobalLoader from "@/components/shared/global-loader";
import { Toaster } from "@/components/ui/sonner";

/**
 * Client-side provider stack.
 *
 * State lives in Zustand stores (`stores/`), which need no provider — this
 * tree only wires up things that genuinely require React context.
 */
export default function Providers({ children }: PropsWithChildren) {
  // One QueryClient per browser session; created in state so it survives
  // re-renders but is never shared between requests on the server.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""}>
        <ThemeProvider themes={["light", "dark", "ocean"]}>
          <GlobalLoadingProvider>
            <FirebaseNotificationProvider autoRequest={false}>
              {children}
              <GlobalLoader />
              <Toaster />
            </FirebaseNotificationProvider>
          </GlobalLoadingProvider>
        </ThemeProvider>
      </GoogleOAuthProvider>
    </QueryClientProvider>
  );
}
