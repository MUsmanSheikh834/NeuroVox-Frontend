import type { ComponentType, ReactNode } from "react";
import { cn } from "@/lib/tailwind-utils/utils";

interface EmptyStateProps {
  icon?: ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  /** Usually the button that resolves the emptiness — "Create your first post". */
  action?: ReactNode;
  className?: string;
}

/**
 * The "there is nothing here" state.
 *
 * Worth a component because an empty list is a design decision, not an absence
 * of one: a blank area reads as a bug, while a titled explanation with a next
 * action reads as a state. Use it for genuine emptiness *and* for errors, so
 * the two do not drift apart visually.
 */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border p-12 text-center",
        className
      )}
    >
      {Icon && (
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
          {/* Decorative: the title already says what this is. */}
          <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
        </div>
      )}

      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>

      {action}
    </div>
  );
}

export default EmptyState;
