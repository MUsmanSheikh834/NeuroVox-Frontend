import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { alternatesFor } from "@/lib/seo/alternates";
import { getQueryClient } from "@/lib/api/query-client";
import { queryKeys } from "@/lib/api/query-keys";
import { fetchPosts } from "@/lib/api/posts";
import { PageHeader } from "@/components/shared/page-header";
import type { Locale } from "@/i18n/routing";
import { PostsTable } from "./_components/posts-table";

type Props = { params: Promise<{ locale: string }> };

const PER_PAGE = 10;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "metadata.pages.dashboard" });

  return {
    title: t("title"),
    description: t("description"),
    alternates: alternatesFor("/dashboard", locale as Locale),
    // Signed-in pages have nothing to offer a crawler and should not compete
    // with the marketing routes in the index.
    robots: { index: false, follow: false },
  };
}

/**
 * Dashboard.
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
export default async function DashboardPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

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
