import { Skeleton } from "@/components/ui/skeleton";

/**
 * Shown while a dashboard route resolves.
 *
 * The presence of this file is what makes Next wrap the route in a Suspense
 * boundary, so the sidebar and header stay interactive instead of the whole
 * page blocking on the slowest thing in it.
 *
 * Match the real page's layout roughly — a skeleton that shifts everything on
 * swap is worse than no skeleton at all.
 */
export default function DashboardLoading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading</span>

      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>

      <Skeleton className="h-64 w-full" />
    </div>
  );
}
