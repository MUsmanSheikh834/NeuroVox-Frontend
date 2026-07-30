import { getTranslations } from "next-intl/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getQueryClient } from "@/server-states/query-client";
import { queryKeys } from "@/server-states/query-keys";
import { fetchPosts } from "@/server-states/services/posts";
import { PageHeader } from "@/components/shared/page-header";
import { PostsTable } from "./posts-table";

const PER_PAGE = 10;

/**
 * Dashboard body.
 *
 * Demonstrates the data-fetching pattern the rest of the app should follow:
 *
 * 1. This Server Component prefetches the first page into a per-request
 *    QueryClient.
 * 2. `dehydrate` serialises that cache and `HydrationBoundary` streams it to
 *    the browser with the HTML.
 * 3. `PostsTable` calls `useQuery` with the *same* key and finds the data
 *    already there — so there is no loading flash on first paint, and no
 *    duplicate request — then owns paging from that point on.
 *
 * The keys must match exactly, which is why they come from `queryKeys` rather
 * than being written inline in both places.
 */
export async function DashboardContent() {
  const t = await getTranslations("dashboard");

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: queryKeys.posts.list({ page: 1, perPage: PER_PAGE }),
    queryFn: () => fetchPosts({ page: 1, perPage: PER_PAGE }),
  });

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} />

      <HydrationBoundary state={dehydrate(queryClient)}>
        <PostsTable />
      </HydrationBoundary>
    </div>
  );
}
