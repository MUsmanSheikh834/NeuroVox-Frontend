"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { ssrSafeStorage } from "./ssr-safe-storage";

interface UiState {
  /** Desktop sidebar collapsed to icons only. Persisted across sessions. */
  sidebarCollapsed: boolean;
  /** Mobile navigation drawer. Deliberately not persisted. */
  mobileNavOpen: boolean;
  hasHydrated: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  openMobileNav: () => void;
  closeMobileNav: () => void;
  toggleMobileNav: () => void;
}

export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileNavOpen: false,
      hasHydrated: false,
      toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      openMobileNav: () => set({ mobileNavOpen: true }),
      closeMobileNav: () => set({ mobileNavOpen: false }),
      toggleMobileNav: () => set((state) => ({ mobileNavOpen: !state.mobileNavOpen })),
    }),
    {
      name: "ui-store",
      storage: ssrSafeStorage,
      partialize: (state) => ({ sidebarCollapsed: state.sidebarCollapsed }),
      onRehydrateStorage: () => () => {
        useUiStore.setState({ hasHydrated: true });
      },
    }
  )
);
