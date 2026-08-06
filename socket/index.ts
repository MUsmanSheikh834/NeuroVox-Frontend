import type { Socket } from "socket.io-client";
import { socketConfig } from "./config";
import { logger } from "@/logger/logger";

/**
 * Realtime transport — Socket.IO or a native WebSocket, chosen by
 * `NEXT_PUBLIC_SOCKET_MODE`.
 *
 * The `socket.io-client` package is ~40 KB, so it is loaded with `await
 * import()` rather than a top-level import: an app that never opens a
 * connection never downloads it, and switching to `websocket` mode drops it
 * entirely. That is why `initializeSocket` is async.
 *
 * Not using realtime? Delete this folder and the `socket.io-client` dependency.
 */
export type UniversalSocket = Socket | WebSocket | null;

let socketPromise: Promise<UniversalSocket> | null = null;
let activeSocket: UniversalSocket = null;

async function connect(): Promise<UniversalSocket> {
  if (typeof window === "undefined") return null;

  if (socketConfig.mode === "socketio") {
    logger.info("[socket] Opening Socket.IO connection");
    const { getSocketIO } = await import("./socket.io");
    return getSocketIO();
  }

  if (socketConfig.mode === "websocket") {
    logger.info("[socket] Opening native WebSocket connection");
    const { getWebSocket } = await import("./websocket");
    return getWebSocket();
  }

  logger.error({ mode: socketConfig.mode }, "[socket] Unknown socket mode");
  return null;
}

/** Open the connection, or return the one already open. Safe to call repeatedly. */
export function initializeSocket(): Promise<UniversalSocket> {
  socketPromise ??= connect().then((socket) => {
    activeSocket = socket;
    return socket;
  });

  return socketPromise;
}

/** The live socket, or null if `initializeSocket` has not resolved yet. */
export function getActiveSocket(): UniversalSocket {
  return activeSocket;
}

export async function closeSocketConnection(): Promise<void> {
  if (!socketPromise) return;

  if (socketConfig.mode === "socketio") {
    const { closeSocketIO } = await import("./socket.io");
    closeSocketIO();
  } else {
    const { closeWebSocket } = await import("./websocket");
    closeWebSocket();
  }

  activeSocket = null;
  socketPromise = null;
  logger.info("[socket] Connection closed");
}

export function isSocketConnected(): boolean {
  if (!activeSocket) return false;
  return activeSocket instanceof WebSocket
    ? activeSocket.readyState === WebSocket.OPEN
    : activeSocket.connected;
}
