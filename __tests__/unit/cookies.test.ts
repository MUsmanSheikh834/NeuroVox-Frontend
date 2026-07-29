import {
  getToken,
  setToken,
  removeToken,
  hasAuthToken,
  setUserCookies,
  getUserFromCookies,
  removeAuthCookies,
} from "@/lib/cookie/cookie";

/**
 * Cookies are the durable session — they are what the middleware in `proxy.ts`
 * reads, so a bug here is a bug in route protection.
 */
describe("auth cookies", () => {
  beforeEach(() => {
    // jsdom keeps cookies between tests; clear them explicitly.
    document.cookie.split("; ").forEach((entry) => {
      const name = entry.split("=")[0];
      if (name) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    });
  });

  it("round-trips the token", () => {
    setToken("abc123");
    expect(getToken()).toBe("abc123");
    expect(hasAuthToken()).toBe(true);
  });

  it("reports no token when none is set", () => {
    expect(getToken()).toBeUndefined();
    expect(hasAuthToken()).toBe(false);
  });

  it("removeToken clears it", () => {
    setToken("abc123");
    removeToken();
    expect(getToken()).toBeUndefined();
  });

  it("round-trips the user display fields", () => {
    setUserCookies({ id: "u1", name: "Ada", email: "ada@example.com" });

    expect(getUserFromCookies()).toMatchObject({
      id: "u1",
      name: "Ada",
      email: "ada@example.com",
    });
  });

  // Email is the field `getUserFromCookies` keys on, so its absence must mean
  // "no session" rather than a half-populated user object.
  it("returns null when the email cookie is absent", () => {
    setUserCookies({ id: "u1", name: "Ada" });
    expect(getUserFromCookies()).toBeNull();
  });

  it("skips undefined fields rather than writing 'undefined'", () => {
    setUserCookies({ id: "u1", email: "ada@example.com" });

    const user = getUserFromCookies();
    expect(user?.name).toBeUndefined();
    expect(document.cookie).not.toContain("undefined");
  });

  it("removeAuthCookies clears the token and every user field", () => {
    setToken("abc123");
    setUserCookies({ id: "u1", name: "Ada", email: "ada@example.com", avatar: "/a.png" });

    removeAuthCookies();

    expect(getToken()).toBeUndefined();
    expect(getUserFromCookies()).toBeNull();
  });
});
