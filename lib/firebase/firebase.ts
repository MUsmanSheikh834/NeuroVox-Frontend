import type { FirebaseApp } from "firebase/app";
import type { MessagePayload, Messaging } from "firebase/messaging";
import { createLogger } from "@/logger/logger";
import { env, features } from "@/lib/env";

/**
 * Firebase Cloud Messaging — push notifications.
 *
 * ## Why every import in here is dynamic
 *
 * The Firebase SDK is ~60 KB of JavaScript. A single static `import` at the top
 * of this file puts it in the bundle of *every route that transitively imports
 * this module* — which, when the auth mutations registered for push, meant the
 * login page shipped the whole SDK to users who had never enabled a
 * notification.
 *
 * So the SDK is pulled in with `await import()` at the point of use, behind a
 * configuration check. An app with no `NEXT_PUBLIC_FIREBASE_*` variables set
 * never downloads a byte of it, and the type-only imports above are erased at
 * compile time so they cost nothing.
 *
 * Not using push at all? Delete this folder, `providers/firebase-notification-
 * provider.tsx`, `hooks/use-notifications.ts` and `public/firebase-messaging-sw.js`.
 */

const log = createLogger("firebase");

const firebaseConfig = {
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

/**
 * Whether push is configured at all.
 *
 * Checked before every dynamic import, so an unconfigured app short-circuits
 * without downloading the SDK — and without `initializeApp` being handed a
 * config full of `undefined`, which is what used to happen at module load.
 */
export const isFirebaseConfigured = features.firebase;

const SERVICE_WORKER_PATH = "/firebase-messaging-sw.js";

let appPromise: Promise<FirebaseApp | null> | null = null;
let messaging: Messaging | null = null;

/** Initialise once per browser session, on first actual use. */
function getFirebaseApp(): Promise<FirebaseApp | null> {
  if (!isFirebaseConfigured || typeof window === "undefined") return Promise.resolve(null);

  appPromise ??= (async () => {
    try {
      const { initializeApp, getApps, getApp } = await import("firebase/app");
      return getApps().length ? getApp() : initializeApp(firebaseConfig);
    } catch (error) {
      log.error({ error }, "Failed to initialise Firebase");
      return null;
    }
  })();

  return appPromise;
}

export const isNotificationSupported = (): boolean => {
  if (typeof window === "undefined") return false;
  return "serviceWorker" in navigator && "Notification" in window && "PushManager" in window;
};

export const getNotificationPermission = (): NotificationPermission | null => {
  if (typeof window === "undefined" || !("Notification" in window)) return null;
  return Notification.permission;
};

async function getMessagingInstance(): Promise<Messaging | null> {
  if (!isNotificationSupported()) {
    log.warn("Push notifications are not supported in this browser");
    return null;
  }

  if (messaging) return messaging;

  const app = await getFirebaseApp();
  if (!app) return null;

  try {
    const { getMessaging } = await import("firebase/messaging");
    messaging = getMessaging(app);
    return messaging;
  } catch (error) {
    log.error({ error }, "Failed to initialise Firebase Messaging");
    return null;
  }
}

/** Resolve once the service worker controlling this scope is active. */
async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  try {
    const registration = await navigator.serviceWorker.register(SERVICE_WORKER_PATH, {
      scope: "/",
    });

    const pending = registration.installing ?? registration.waiting;
    if (pending) {
      await new Promise<void>((resolve) => {
        pending.addEventListener("statechange", () => {
          if (pending.state === "activated") resolve();
        });
      });
    }

    return registration;
  } catch (error) {
    log.error({ error }, "Service worker registration failed");
    return null;
  }
}

async function requestToken(registration: ServiceWorkerRegistration): Promise<string | null> {
  const messagingInstance = await getMessagingInstance();
  if (!messagingInstance) return null;

  const vapidKey = env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    log.error("NEXT_PUBLIC_FIREBASE_VAPID_KEY is not set — cannot mint a token");
    return null;
  }

  try {
    const { getToken } = await import("firebase/messaging");
    return await getToken(messagingInstance, { vapidKey, serviceWorkerRegistration: registration });
  } catch (error) {
    log.error({ error }, "Failed to get FCM token");
    return null;
  }
}

/** Prompt the user, then register and mint a token. Returns null on any refusal. */
export const requestNotificationPermission = async (): Promise<string | null> => {
  if (!isFirebaseConfigured || !isNotificationSupported()) return null;

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    log.info({ permission }, "Notification permission not granted");
    return null;
  }

  const registration = await registerServiceWorker();
  if (!registration) return null;

  return requestToken(registration);
};

/** Read the existing token without prompting. Null unless already granted. */
export const getCurrentFCMToken = async (): Promise<string | null> => {
  if (!isFirebaseConfigured || getNotificationPermission() !== "granted") return null;

  try {
    // `ready` resolves once a worker controls this page — a fixed timeout here
    // would be a race, not a fix.
    await navigator.serviceWorker.ready;

    const registration = await navigator.serviceWorker.getRegistration(SERVICE_WORKER_PATH);
    if (!registration) return null;

    return requestToken(registration);
  } catch (error) {
    log.error({ error }, "Failed to read the current FCM token");
    return null;
  }
};

/**
 * Subscribe to messages that arrive while the tab is focused.
 *
 * Async because the SDK is loaded on demand; await the returned promise to get
 * the unsubscribe function.
 */
export const onForegroundMessage = async (
  callback: (payload: MessagePayload) => void
): Promise<() => void> => {
  const messagingInstance = await getMessagingInstance();
  if (!messagingInstance) return () => {};

  const { onMessage } = await import("firebase/messaging");
  return onMessage(messagingInstance, callback);
};

export type { MessagePayload };
