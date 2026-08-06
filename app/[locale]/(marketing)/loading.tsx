import { Skeleton } from "@/components/ui/skeleton";

export default function MarketingLoading() {
  return (
    <section
      className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 py-24"
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="sr-only">Loading</span>
      <Skeleton className="h-12 w-3/4" />
      <Skeleton className="h-6 w-full max-w-xl" />
      <div className="flex gap-3">
        <Skeleton className="h-11 w-32" />
        <Skeleton className="h-11 w-32" />
      </div>
    </section>
  );
}
