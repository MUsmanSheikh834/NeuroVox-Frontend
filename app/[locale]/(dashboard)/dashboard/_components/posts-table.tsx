"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { fetchPosts } from "@/server-states/services/posts";
import { queryKeys } from "@/server-states/query-keys";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { ChevronLeft, ChevronRight, FileText } from "@/lib/icons/icons";
import { apiErrorKey } from "@/server-states/error-message";

const PER_PAGE = 10;

/**
 * The reference data-fetching component.
 *
 * The page above prefetched page 1 on the server and streamed it in through
 * `HydrationBoundary`, so this renders with data already present — no spinner
 * on first paint — and `useQuery` takes over for subsequent pages.
 *
 * `keepPreviousData` holds the current rows while the next page loads, so
 * paging does not collapse the table to a skeleton and shift the layout.
 */
export function PostsTable() {
  const t = useTranslations("dashboard.posts");
  const at = useTranslations("api");
  const [page, setPage] = useState(1);

  const { data, isPending, isError, error, isPlaceholderData } = useQuery({
    queryKey: queryKeys.posts.list({ page, perPage: PER_PAGE }),
    queryFn: () => fetchPosts({ page, perPage: PER_PAGE }),
    placeholderData: keepPreviousData,
  });

  if (isPending) {
    return (
      <div className="space-y-2" role="status" aria-busy="true">
        <span className="sr-only">{t("loading")}</span>
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <EmptyState icon={FileText} title={t("errorTitle")} description={at(apiErrorKey(error))} />
    );
  }

  if (data.items.length === 0) {
    return (
      <EmptyState icon={FileText} title={t("emptyTitle")} description={t("emptyDescription")} />
    );
  }

  const lastPage = Math.max(1, Math.ceil(data.total / data.perPage));

  return (
    <div className="space-y-4">
      <div aria-busy={isPlaceholderData} className={isPlaceholderData ? "opacity-60" : undefined}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columnTitle")}</TableHead>
              <TableHead>{t("columnAuthor")}</TableHead>
              <TableHead>{t("columnPublished")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.items.map((post) => (
              <TableRow key={post.id}>
                <TableCell className="font-medium">{post.title}</TableCell>
                <TableCell>{post.author}</TableCell>
                <TableCell>
                  {/* `<time>` carries the machine-readable value; the visible
                      text is formatted in the user's locale. */}
                  <time dateTime={post.publishedAt}>
                    {new Date(post.publishedAt).toLocaleDateString(undefined, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {t("pageStatus", { page: data.page, total: lastPage })}
        </p>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page === 1}
          >
            <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            {t("previous")}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((current) => current + 1)}
            disabled={page >= lastPage}
          >
            {t("next")}
            <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  );
}
