# Documentation

Everything about this boilerplate, organised so you can read the two pages you
need instead of all of them.

New here? Read [Getting Started](./01-getting-started.md), then
[Project Structure](./02-project-structure.md). Everything else is reference.

## Contents

| #   | Guide                                                | What it covers                                            |
| --- | ---------------------------------------------------- | --------------------------------------------------------- |
| 01  | [Getting Started](./01-getting-started.md)           | Install, the pinned toolchain, scripts, first run         |
| 02  | [Project Structure](./02-project-structure.md)       | Every folder, what belongs in it, and why                 |
| 03  | [Routing & Layouts](./03-routing-and-layouts.md)     | Route groups, adding a page, error and loading boundaries |
| 04  | [Internationalisation](./04-internationalisation.md) | Locales, message catalogues, RTL, type-safe routes        |
| 05  | [Styling & Theming](./05-styling-and-theming.md)     | Tailwind 4, design tokens, dark mode, RTL-safe CSS        |

Guides 06 onwards are not written yet. Until they are, the
[project README](../README.md) is the reference for data fetching, auth, forms,
state, environment variables, security and testing; [`CLAUDE.md`](../CLAUDE.md)
states the conventions as rules in one page; and the
[engineering handbook](../.claude/handbook/README.md) explains why each layer is
built the way it is, with a review checklist per chapter.

## Common tasks

| I want to…                  | Go to                                                                                  |
| --------------------------- | -------------------------------------------------------------------------------------- |
| Add a page                  | [Routing & Layouts → Adding a route](./03-routing-and-layouts.md#adding-a-route)       |
| Point this at my backend    | [README → Wiring your API](../README.md#wiring-your-api)                               |
| Fetch data from an API      | [Routing & Layouts → Calling an API](./03-routing-and-layouts.md#calling-an-api)       |
| Add a language              | [Internationalisation → Adding a locale](./04-internationalisation.md#adding-a-locale) |
| Change the colours          | [Styling & Theming → Design tokens](./05-styling-and-theming.md#design-tokens)         |
| Add an environment variable | [README → Environment variables](../README.md#environment-variables)                   |
| Understand a folder         | [Project Structure](./02-project-structure.md)                                         |

---

[← Back to the project README](../README.md)
