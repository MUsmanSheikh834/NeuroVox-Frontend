import type { ReactNode } from "react";
import { cn } from "@/lib/tailwind-utils/utils";

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Primary actions for the page, rendered opposite the title. */
  actions?: ReactNode;
  className?: string;
}

/**
 * Title block for a page.
 *
 * Renders the `<h1>`, which is the point: every page needs exactly one, and
 * hand-rolling the heading per page is how a route ends up with two or none —
 * both of which break document structure for screen-reader users navigating by
 * heading.
 */
export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
  return (
    <header
      className={cn("flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between", className)}
    >
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>

      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

export default PageHeader;
