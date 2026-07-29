import { z } from "zod";
import { apiFetch } from "./client";

/**
 * A worked example of a data-fetching module.
 *
 * This is the pattern every feature should copy: a schema describing what the
 * endpoint returns, a typed function, and no `any` anywhere between the network
 * and the component.
 *
 * It currently resolves against an in-module fixture so the starter runs with
 * no backend — see `fetchPosts` for the one-line swap.
 */

export const postSchema = z.object({
  id: z.number(),
  title: z.string(),
  body: z.string(),
  author: z.string(),
  publishedAt: z.string(),
});

export const postListSchema = z.object({
  items: z.array(postSchema),
  total: z.number(),
  page: z.number(),
  perPage: z.number(),
});

export type Post = z.infer<typeof postSchema>;
export type PostList = z.infer<typeof postListSchema>;

export interface PostListParams {
  page?: number;
  perPage?: number;
}

const FIXTURE_TOTAL = 23;

/** Deterministic fixture — no `Math.random`, so server and client agree. */
function fixturePage({ page, perPage }: { page: number; perPage: number }): PostList {
  const start = (page - 1) * perPage;
  const count = Math.max(0, Math.min(perPage, FIXTURE_TOTAL - start));

  return {
    items: Array.from({ length: count }, (_, index) => {
      const id = start + index + 1;
      return {
        id,
        title: `Example post ${id}`,
        body: "Replace this module with real requests — the shape is already typed.",
        author: "Demo Author",
        publishedAt: new Date(Date.UTC(2026, 0, 1 + id)).toISOString(),
      };
    }),
    total: FIXTURE_TOTAL,
    page,
    perPage,
  };
}

/**
 * Fetch a page of posts.
 *
 * Callable from a Server Component *and* from `useQuery` in the browser —
 * that is the point of `apiFetch`. The `next.revalidate` option only has an
 * effect on the server, where it opts the response into ISR.
 *
 * **To use a real API:** delete the fixture branch and keep the `apiFetch` call.
 */
export async function fetchPosts({
  page = 1,
  perPage = 10,
}: PostListParams = {}): Promise<PostList> {
  const USE_FIXTURE = true;

  if (USE_FIXTURE) {
    return postListSchema.parse(fixturePage({ page, perPage }));
  }

  return apiFetch("/posts", {
    query: { page, perPage },
    schema: postListSchema,
    // Cached for a minute and tagged, so a mutation can call
    // `revalidateTag("posts")` instead of guessing at a path.
    next: { revalidate: 60, tags: ["posts"] },
  });
}
