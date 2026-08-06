"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { useNotifications, type UseNotificationsReturn } from "@/hooks/use-notifications";
import { useIsAuthenticated } from "@/server-states/store/auth-store";

const FirebaseNotificationContext = createContext<UseNotificationsReturn | null>(null);

export interface FirebaseNotificationProviderProps {
  children: ReactNode;
  /**
   * Prompt for permission as soon as a user is signed in.
   *
   * Off by default on purpose: an unprompted permission dialog on first load is
   * the fastest way to get permanently blocked by the browser. Turn it on only
   * once the user has done something that explains why you are asking.
   */
  autoRequest?: boolean;
}

export function FirebaseNotificationProvider({
  children,
  autoRequest = false,
}: FirebaseNotificationProviderProps) {
  const notifications = useNotifications();
  const isAuthenticated = useIsAuthenticated();

  // `requestPermission` is stable but `notifications` is not; a ref keeps the
  // effect keyed on the things that should actually retrigger it.
  const requestPermission = notifications.requestPermission;
  const hasRequested = useRef(false);

  useEffect(() => {
    if (!autoRequest || !isAuthenticated) return;
    if (notifications.permission !== "default" || hasRequested.current) return;

    // Guarded so a re-render mid-prompt cannot open a second dialog. This used
    // to run during render, which could fire the prompt more than once.
    hasRequested.current = true;
    void requestPermission();
  }, [autoRequest, isAuthenticated, notifications.permission, requestPermission]);

  return (
    <FirebaseNotificationContext.Provider value={notifications}>
      {children}
    </FirebaseNotificationContext.Provider>
  );
}

export function useFirebaseNotifications(): UseNotificationsReturn {
  const context = useContext(FirebaseNotificationContext);
  if (!context) {
    throw new Error("useFirebaseNotifications must be used within FirebaseNotificationProvider");
  }
  return context;
}
