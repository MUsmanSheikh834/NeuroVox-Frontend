import { z } from "zod";
import { apiFetch } from "../client";
import { endpoints } from "../endpoints";

/**
 * A worked example of a data-fetching module.
 *
 * This is the pattern every feature should copy: a schema describing what the
 * endpoint returns, a typed function, the path taken from `endpoints.ts`, and no
 * `any` anywhere between the network and the component.
 *
 * Delete this file once you have real features — it exists to be imitated, not
 * kept.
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

/**
 * Fetch a page of posts.
 *
 * Callable from a Server Component *and* from `useQuery` in the browser — that is
 * the point of `apiFetch`. The `next.revalidate` option only has an effect on
 * the server, where it opts the response into ISR.
 */
export async function fetchPosts({
  page = 1,
  perPage = 10,
}: PostListParams = {}): Promise<PostList> {
  return apiFetch(endpoints.posts.list, {
    query: { page, perPage },
    schema: postListSchema,
    // Cached for a minute and tagged, so a mutation can call
    // `revalidateTag("posts")` instead of guessing at a path.
    next: { revalidate: 60, tags: ["posts"] },
  });
}
