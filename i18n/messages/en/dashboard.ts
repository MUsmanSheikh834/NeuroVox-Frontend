const dashboard = {
  title: "Dashboard",
  description: "An example of the data-fetching pattern this starter uses.",

  // Posts table — the worked Server-prefetch + useQuery example.
  posts: {
    columnTitle: "Title",
    columnAuthor: "Author",
    columnPublished: "Published",
    loading: "Loading posts",
    emptyTitle: "No posts yet",
    emptyDescription: "Posts you create will appear here.",
    errorTitle: "Could not load posts",
    errorDescription: "Something went wrong. Try again in a moment.",
    pageStatus: "Page {page} of {total}",
    previous: "Previous",
    next: "Next",
  },
} as const;

export default dashboard;
export type DashboardMessages = typeof dashboard;
