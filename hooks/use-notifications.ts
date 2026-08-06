"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getCurrentFCMToken,
  getNotificationPermission,
  isFirebaseConfigured,
  isNotificationSupported,
  onForegroundMessage,
  requestNotificationPermission,
} from "@/lib/firebase/firebase";
import { createLogger } from "@/logger/logger";
import { toast } from "sonner";

const log = createLogger("use-notifications");

export type NotificationPermissionState = "default" | "granted" | "denied" | "unsupported";

export interface UseNotificationsReturn {
  fcmToken: string | null;
  permission: NotificationPermissionState;
  isSupported: boolean;
  isLoading: boolean;
  error: string | null;
  requestPermission: () => Promise<string | null>;
  refreshToken: () => Promise<string | null>;
}

/**
 * Push notification state.
 *
 * Every call into `lib/firebase/firebase.ts` loads the SDK on demand, so an app
 * without `NEXT_PUBLIC_FIREBASE_*` configured never downloads it — this hook
 * stays inert rather than erroring.
 */
export function useNotifications(): UseNotificationsReturn {
  const isSupported = isFirebaseConfigured && isNotificationSupported();

  // Read the real permission during the initial state computation rather than
  // in an effect, so there is no render where a granted user looks "default".
  // The function form keeps it off the server render.
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    isSupported
      ? ((getNotificationPermission() ?? "default") as NotificationPermissionState)
      : "unsupported"
  );
  const [fcmToken, setFcmToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestPermission = useCallback(async (): Promise<string | null> => {
    if (!isSupported) {
      setError("Notifications are not supported or Firebase is not configured");
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const token = await requestNotificationPermission();
      setPermission((getNotificationPermission() ?? "default") as NotificationPermissionState);
      setFcmToken(token);
      return token;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to request permission";
      setError(message);
      log.error({ error: err }, "Error requesting notification permission");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isSupported]);

  const refreshToken = useCallback(async (): Promise<string | null> => {
    if (!isSupported || permission !== "granted") return null;

    setIsLoading(true);
    setError(null);

    try {
      const token = await getCurrentFCMToken();
      setFcmToken(token);
      return token;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to refresh token";
      setError(message);
      log.error({ error: err }, "Error refreshing FCM token");
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isSupported, permission]);

  // Pick up an existing token for a user who already granted permission.
  useEffect(() => {
    if (!isSupported || permission !== "granted") return;

    let active = true;
    getCurrentFCMToken()
      .then((token) => {
        if (active && token) setFcmToken(token);
      })
      .catch((err) => log.error({ error: err }, "Error reading the initial FCM token"));

    return () => {
      active = false;
    };
  }, [isSupported, permission]);

  // Foreground messages do not raise a system notification, so surface them.
  useEffect(() => {
    if (!isSupported || permission !== "granted") return;

    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    onForegroundMessage((payload) => {
      toast.success(payload.notification?.title ?? "Notification", {
        description: payload.notification?.body,
        duration: 5000,
      });
    })
      .then((fn) => {
        // The subscription resolves asynchronously; if the effect was cleaned
        // up in the meantime, unsubscribe immediately instead of leaking.
        if (cancelled) fn();
        else unsubscribe = fn;
      })
      .catch((err) => log.error({ error: err }, "Failed to subscribe to foreground messages"));

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [isSupported, permission]);

  return { fcmToken, permission, isSupported, isLoading, error, requestPermission, refreshToken };
}
