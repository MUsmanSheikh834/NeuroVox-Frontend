import { cn } from "@/lib/tailwind-utils/utils";

/**
 * Placeholder block for content that has not arrived yet.
 *
 * `aria-hidden` because the shapes mean nothing to a screen reader — the
 * surrounding region should carry `aria-busy` and announce the real state.
 * `motion-reduce:animate-none` respects a user who has asked for less motion.
 */
function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("bg-accent animate-pulse rounded-md motion-reduce:animate-none", className)}
      {...props}
    />
  );
}

export { Skeleton };
