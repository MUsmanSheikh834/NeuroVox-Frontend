import en from "@/i18n/messages/en/index";
import ur from "@/i18n/messages/ur/index";
import ar from "@/i18n/messages/ar/index";
import { routing, isRtlLocale } from "@/i18n/routing";

/** Flatten a message tree into dotted key paths. Arrays count as leaves. */
function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key)
  );
}

const CATALOGUES = { en, ur, ar } as const;

describe("i18n message catalogues", () => {
  const englishKeys = flattenKeys(en).sort();

  it("defines a catalogue for every configured locale", () => {
    expect(Object.keys(CATALOGUES).sort()).toEqual([...routing.locales].sort());
  });

  // The point of this suite: adding a key in one locale and forgetting the
  // others is the single most common way translations rot.
  it.each(["ur", "ar"] as const)("%s has exactly the same keys as en", (locale) => {
    const localeKeys = flattenKeys(CATALOGUES[locale]).sort();

    expect(englishKeys.filter((key) => !localeKeys.includes(key))).toEqual([]);
    expect(localeKeys.filter((key) => !englishKeys.includes(key))).toEqual([]);
  });

  it.each(Object.keys(CATALOGUES) as Array<keyof typeof CATALOGUES>)(
    "%s has no empty message values",
    (locale) => {
      const empty: string[] = [];

      const walk = (value: unknown, path: string) => {
        if (typeof value === "string") {
          if (value.trim() === "") empty.push(path);
          return;
        }
        if (typeof value === "object" && value !== null) {
          Object.entries(value).forEach(([key, child]) =>
            walk(child, path ? `${path}.${key}` : key)
          );
        }
      };

      walk(CATALOGUES[locale], "");
      expect(empty).toEqual([]);
    }
  );
});

describe("routing configuration", () => {
  it("uses en as the default locale", () => {
    expect(routing.defaultLocale).toBe("en");
    expect(routing.locales).toContain("en");
  });

  it("declares every route the app renders", () => {
    const expected = [
      "/",
      "/workspace",
      "/compression",
      "/federated",
      "/molecular",
      "/datasets",
      "/dashboard",
      "/login",
      "/signup",
      "/forgot",
      "/otp",
      "/reset",
    ];
    expect(Object.keys(routing.pathnames).sort()).toEqual(expected.sort());
  });

  it("marks Arabic and Urdu as right-to-left", () => {
    expect(isRtlLocale("ar")).toBe(true);
    expect(isRtlLocale("ur")).toBe(true);
    expect(isRtlLocale("en")).toBe(false);
  });
});
