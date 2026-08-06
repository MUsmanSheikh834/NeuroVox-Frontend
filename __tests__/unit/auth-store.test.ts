import { useAuthStore } from "@/server-states/store/auth-store";
import type { User } from "@/server-states/types";

const USER: User = { id: "u1", name: "Ada", email: "ada@example.com" };

describe("auth store", () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, token: null, isInitialized: false });
  });

  it("starts empty and uninitialised", () => {
    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
    expect(state.isInitialized).toBe(false);
  });

  it("setSession stores the session and marks initialised", () => {
    useAuthStore.getState().setSession({ user: USER, token: "t1" });

    const state = useAuthStore.getState();
    expect(state.user).toEqual(USER);
    expect(state.token).toBe("t1");
    // Both must flip together, or `useAuth` reports isLoading forever.
    expect(state.isInitialized).toBe(true);
  });

  it("markInitialized records that cookies were read, without a session", () => {
    useAuthStore.getState().markInitialized();

    const state = useAuthStore.getState();
    expect(state.isInitialized).toBe(true);
    expect(state.token).toBeNull();
  });

  it("clearSession drops the session", () => {
    useAuthStore.getState().setSession({ user: USER, token: "t1" });
    useAuthStore.getState().clearSession();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.token).toBeNull();
  });

  /**
   * The store is deliberately not persisted — the token lives in a cookie, and
   * `localStorage` is readable by any injected script. A `persist` middleware
   * added here would be a security regression, so it is asserted.
   */
  it("does not write the session to localStorage", () => {
    useAuthStore.getState().setSession({ user: USER, token: "super-secret" });

    const dump = JSON.stringify(window.localStorage);
    expect(dump).not.toContain("super-secret");
    expect(window.localStorage.getItem("auth-store")).toBeNull();
  });
});
