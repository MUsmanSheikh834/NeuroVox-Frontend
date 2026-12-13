/**
 * Query keys, in one place.
 *
 * Without a factory, keys get written inline at each call site — `["posts", 1]`
 * here, `["post", 1]` there — and then `invalidateQueries` silently matches
 * nothing. Because TanStack Query matches keys by prefix, defining them
 * hierarchically also makes bulk invalidation fall out for free:
 *
 * ```ts
 * queryClient.invalidateQueries({ queryKey: queryKeys.posts.all });   // every post query
 * queryClient.invalidateQueries({ queryKey: queryKeys.posts.detail(1) }); // just post 1
 * ```
 *
 * `as const` throughout, so the keys are literal tuples rather than `string[]`.
 */
export const queryKeys = {
  posts: {
    all: ["posts"] as const,
    lists: () => [...queryKeys.posts.all, "list"] as const,
    list: (params: { page: number; perPage: number }) =>
      [...queryKeys.posts.lists(), params] as const,
    details: () => [...queryKeys.posts.all, "detail"] as const,
    detail: (id: string | number) => [...queryKeys.posts.details(), id] as const,
  },

  session: {
    all: ["session"] as const,
    current: () => [...queryKeys.session.all, "current"] as const,
  },

  neurovox: {
    all: ["neurovox"] as const,
    health: () => [...queryKeys.neurovox.all, "health"] as const,
    cases: () => [...queryKeys.neurovox.all, "cases"] as const,
    volumePacks: () => [...queryKeys.neurovox.all, "volume-pack"] as const,
    volumePack: (caseId: string, modality: string, operatingPoint: string) =>
      [...queryKeys.neurovox.volumePacks(), caseId, modality, operatingPoint] as const,
    compression: (params: {
      caseId: string;
      modality: string;
      operatingPoint: string;
      ganRefinement: boolean;
    }) => [...queryKeys.neurovox.all, "compression", params] as const,
    federated: (params: { algorithm: string; partition: string; numClients: number }) =>
      [...queryKeys.neurovox.all, "federated", params] as const,
    molecular: () => [...queryKeys.neurovox.all, "molecular"] as const,
    datasets: () => [...queryKeys.neurovox.all, "datasets"] as const,
  },
} as const;
