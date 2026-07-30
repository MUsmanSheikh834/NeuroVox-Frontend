import { QueryClient, defaultShouldDehydrateQuery, isServer } from "@tanstack/react-query";
import { isApiError } from "./errors";

/**
 * One QueryClient factory for both environments.
 *
 * On the **server** a fresh client is made per request — sharing one across
 * requests would leak one user's data into another's prefetch. In the
 * **browser** the client is a singleton, kept in a module variable so a
 * Suspense-triggered re-render does not throw away the cache.
 */
export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Anything above 0 stops the client immediately refetching data the
        // server just prefetched and streamed into the page.
        staleTime: 60 * 1000,
        gcTime: 5 * 60 * 1000,
        refetchOnWindowFocus: true,
        retry: (failureCount, error) => {
          // Retrying a 401 or a 422 just repeats the same failure more slowly.
          if (isApiError(error) && !error.isRetryable) return false;
          return failureCount < 2;
        },
      },
      mutations: {
        // A mutation is not idempotent — replaying one can double-charge.
        retry: false,
      },
      dehydrate: {
        // Include still-pending queries so a streamed prefetch reaches the
        // client as a promise rather than being dropped and refetched.
        shouldDehydrateQuery: (query) =>
          defaultShouldDehydrateQuery(query) || query.state.status === "pending",
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

export function getQueryClient(): QueryClient {
  if (isServer) return makeQueryClient();

  browserQueryClient ??= makeQueryClient();
  return browserQueryClient;
}
