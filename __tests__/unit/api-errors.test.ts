import { ApiError, isApiError, kindForStatus } from "@/server-states/errors";

describe("kindForStatus", () => {
  it.each([
    [401, "auth"],
    [403, "auth"],
    [400, "validation"],
    [422, "validation"],
    [404, "client"],
    [429, "client"],
    [500, "server"],
    [503, "server"],
  ])("maps %i to %s", (status, expected) => {
    expect(kindForStatus(status)).toBe(expected);
  });
});

describe("ApiError", () => {
  it("carries status, field errors and a request id", () => {
    const error = new ApiError({
      kind: "validation",
      message: "Invalid",
      status: 422,
      fieldErrors: { email: ["taken"] },
      requestId: "req-1",
    });

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("ApiError");
    expect(error.status).toBe(422);
    expect(error.fieldErrors).toEqual({ email: ["taken"] });
    expect(error.requestId).toBe("req-1");
  });

  it("preserves the underlying cause", () => {
    const cause = new Error("socket hang up");
    const error = new ApiError({ kind: "network", message: "failed", cause });
    expect(error.cause).toBe(cause);
  });

  /**
   * `isRetryable` decides whether the query client retries. Getting it wrong in
   * either direction is costly: retrying a 422 hammers the API with a request
   * that can never succeed, and *not* retrying a blip fails a page needlessly.
   */
  describe("isRetryable", () => {
    it.each(["network", "timeout", "server"] as const)("%s is retryable", (kind) => {
      expect(new ApiError({ kind, message: "" }).isRetryable).toBe(true);
    });

    it.each(["auth", "validation", "client", "parse"] as const)("%s is not retryable", (kind) => {
      expect(new ApiError({ kind, message: "" }).isRetryable).toBe(false);
    });
  });
});

describe("isApiError", () => {
  it("narrows an ApiError", () => {
    expect(isApiError(new ApiError({ kind: "server", message: "boom" }))).toBe(true);
  });

  it.each([new Error("plain"), "string", null, undefined, { kind: "server" }])(
    "rejects %p",
    (value) => {
      expect(isApiError(value)).toBe(false);
    }
  );
});
