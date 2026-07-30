const pages = {
  home: {
    title: "Your Next.js app starts here",
    description:
      "Typed routing and i18n, Zustand + React Query state, Zod-validated forms, and a themed component library — already wired up.",
    primaryAction: "Open dashboard",
    secondaryAction: "Sign in",
  },
} as const;

export default pages;
export type PagesMessages = typeof pages;
