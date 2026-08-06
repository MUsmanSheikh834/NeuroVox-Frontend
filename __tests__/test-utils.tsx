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

/**
 * Stub the network, not the service module.
 *
 * The alternative — `jest.mock("@/server-states/services/auth")` — asserts that a component
 * called a function, which is the least interesting part. Replacing `fetch` keeps
 * the real client in the path, so URL building, headers and zod parsing are all
 * still under test, and a broken `endpoints.ts` entry actually fails something.
 *
 * `installFetchMock()` belongs in a `beforeEach`; the returned mock is reset for
 * you between tests.
 */
export const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();

export function installFetchMock(): typeof fetchMock {
  fetchMock.mockReset();
  // Default: fail loudly. A test that forgets to set a response should say so,
  // not hang until the client's 15s timeout fires.
  fetchMock.mockRejectedValue(new Error("fetch was called with no mocked response"));
  global.fetch = fetchMock as unknown as typeof global.fetch;
  return fetchMock;
}

/** Build a `Response` the typed client will accept. */
export function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(),
    json: async () => body,
  } as Response;
}

export * from "@testing-library/react";
export { default as userEvent } from "@testing-library/user-event";
