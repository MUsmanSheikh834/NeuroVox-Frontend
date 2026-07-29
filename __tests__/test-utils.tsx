import type { ReactElement, ReactNode } from "react";
import { render, type RenderOptions, type RenderResult } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import messages from "@/i18n/messages/en/index";

/**
 * Render a component with the providers it actually runs under.
 *
 * Bare `render()` from Testing Library is not enough here: anything calling
 * `useTranslations` throws without `NextIntlClientProvider`, and anything using
 * a query or mutation throws without a `QueryClientProvider`. Without this
 * helper each test rebuilds the same wrapper slightly differently and they
 * drift apart.
 *
 * The real English catalogue is used rather than a stub, so a test also fails
 * when a translation key is missing — which is the bug that actually happens.
 */
function makeTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // Retries turn one deliberate failure into a multi-second timeout.
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false },
    },
  });
}

interface RenderWithProvidersOptions extends Omit<RenderOptions, "wrapper"> {
  locale?: string;
  queryClient?: QueryClient;
}

export function renderWithProviders(
  ui: ReactElement,
  {
    locale = "en",
    queryClient = makeTestQueryClient(),
    ...options
  }: RenderWithProvidersOptions = {}
): RenderResult & { queryClient: QueryClient } {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </QueryClientProvider>
    );
  }

  return { ...render(ui, { wrapper: Wrapper, ...options }), queryClient };
}

export * from "@testing-library/react";
export { default as userEvent } from "@testing-library/user-event";
