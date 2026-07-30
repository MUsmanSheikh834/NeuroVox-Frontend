import { createJSONStorage, type StateStorage } from "zustand/middleware";

/**
 * localStorage does not exist while rendering on the server. Zustand's persist
 * middleware runs at module-evaluation time, which happens on the server too,
 * so hand it a no-op store there instead of letting it throw.
 */
const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => undefined,
  removeItem: () => undefined,
};

export const ssrSafeStorage = createJSONStorage(() =>
  typeof window === "undefined" ? noopStorage : window.localStorage
);
