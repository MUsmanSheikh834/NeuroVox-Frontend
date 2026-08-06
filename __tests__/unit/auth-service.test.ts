import { fetchMock, installFetchMock, jsonResponse } from "../test-utils";
import { login, requestPasswordReset, signup, verifyOtp } from "@/server-states/services/auth";
import { endpoints } from "@/server-states/endpoints";
import { isApiError } from "@/server-states/errors";

/**
 * The auth data layer, exercised through the real typed client.
 *
 * `fetch` is stubbed, nothing else is — so these tests cover the parts most likely
 * to break silently: the path taken from `endpoints.ts`, the JSON body, and the
 * zod parse on the way back. Mocking `server-states/services/auth.ts` itself would assert
 * only that a function was called.
 */

const VALID_USER = { id: "usr_1", name: "Ada Lovelace", email: "ada@example.com" };

function lastRequest(): { url: string; init: RequestInit } {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, init };
}

describe("server-states/auth", () => {
  beforeEach(() => {
    installFetchMock();
  });

  describe("login", () => {
    it("posts to the configured endpoint and returns the parsed session", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ token: "token-abc", user: VALID_USER }));

      const result = await login({ email: "ada@example.com", password: "password123" });

      expect(result).toEqual({ token: "token-abc", user: VALID_USER });

      const { url, init } = lastRequest();
      // Asserted against `endpoints`, not a literal: renaming the path there must
      // not be able to break the app without breaking a test.
      expect(url).toContain(endpoints.auth.login);
      expect(init.method).toBe("POST");
      expect(JSON.parse(init.body as string)).toEqual({
        email: "ada@example.com",
        password: "password123",
      });
    });

    it("rejects a malformed payload before it reaches the network", async () => {
      await expect(login({ email: "not-an-email", password: "x" })).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("throws an auth-kind ApiError on 401", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ message: "Unauthorized" }, 401));

      const error = await login({ email: "ada@example.com", password: "wrong" }).catch((e) => e);

      expect(isApiError(error)).toBe(true);
      expect(error.kind).toBe("auth");
      expect(error.status).toBe(401);
      // 401 is the user's problem to fix, so retrying it is pointless.
      expect(error.isRetryable).toBe(false);
    });

    it("throws a server-kind, retryable ApiError on 503", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ message: "Service Unavailable" }, 503));

      const error = await login({ email: "ada@example.com", password: "password123" }).catch(
        (e) => e
      );

      expect(error.kind).toBe("server");
      expect(error.isRetryable).toBe(true);
    });

    it("throws a parse error when the response omits a field", async () => {
      // The failure this guards: a backend renames `token`, and without a schema
      // the app carries `undefined` around until a component renders blank.
      fetchMock.mockResolvedValue(jsonResponse({ user: VALID_USER }));

      const error = await login({ email: "ada@example.com", password: "password123" }).catch(
        (e) => e
      );

      expect(error.kind).toBe("parse");
      expect(error.message).toContain("token");
    });

    /**
     * The demo account exists so the app can be signed into with no backend
     * running. Two properties matter and neither is obvious from reading the
     * call site: it must not touch the network, and it must not recognise
     * anything but the exact pair.
     */
    describe("the development demo account", () => {
      it("returns a session without a request", async () => {
        const result = await login({ email: "example@gmail.com", password: "Password@123" });

        expect(result.token).toBeTruthy();
        expect(result.user.email).toBe("example@gmail.com");
        expect(fetchMock).not.toHaveBeenCalled();
      });

      it("does not short-circuit a near miss", async () => {
        // The guard is an equality check, not a prefix or a case-insensitive
        // one — a wrong password on the demo address must still hit the API.
        fetchMock.mockResolvedValue(jsonResponse({ token: "token-abc", user: VALID_USER }));

        await login({ email: "example@gmail.com", password: "Password@1234" });

        expect(fetchMock).toHaveBeenCalled();
        expect(lastRequest().url).toContain(endpoints.auth.login);
      });
    });
  });

  describe("signup", () => {
    it("posts name, email and password", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ token: "token-abc", user: VALID_USER }));

      await signup({ name: "Ada Lovelace", email: "ada@example.com", password: "password123" });

      const { url, init } = lastRequest();
      expect(url).toContain(endpoints.auth.signup);
      expect(JSON.parse(init.body as string)).toEqual({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "password123",
      });
    });

    it("rejects a password below the minimum length without a request", async () => {
      await expect(
        signup({ name: "Ada", email: "ada@example.com", password: "short" })
      ).rejects.toThrow();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("requestPasswordReset", () => {
    it("resolves on a 204 with no body to parse", async () => {
      fetchMock.mockResolvedValue(jsonResponse(undefined, 204));

      await expect(requestPasswordReset("ada@example.com")).resolves.toBeUndefined();
      expect(lastRequest().url).toContain(endpoints.auth.forgotPassword);
    });
  });

  describe("verifyOtp", () => {
    it("returns the reset token", async () => {
      fetchMock.mockResolvedValue(jsonResponse({ resetToken: "reset-xyz" }));

      await expect(verifyOtp("123456")).resolves.toEqual({ resetToken: "reset-xyz" });
      expect(lastRequest().url).toContain(endpoints.auth.verifyOtp);
    });
  });
});
