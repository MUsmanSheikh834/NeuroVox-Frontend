"use client";

import * as React from "react";

/**
 * Responsive helpers.
 *
 * Everything here reads the viewport through `useSyncExternalStore`, which is
 * the supported way to subscribe React to a browser API: the server snapshot
 * is explicit, there is no setState-inside-an-effect, and no render happens
 * before the correct value is known.
 */
export const BREAKPOINTS = {
  xs: 400,
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  "2xl": 1536,
} as const;

export type BreakpointKey = keyof typeof BREAKPOINTS;
export type DeviceType = "mobile" | "tablet" | "desktop" | "large-desktop";
export type Orientation = "portrait" | "landscape";

export interface ResponsiveState {
  width: number;
  height: number;
  deviceType: DeviceType;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLargeDesktop: boolean;
  orientation: Orientation;
  isTouchDevice: boolean;
  breakpoint: BreakpointKey;
}

function getDeviceType(width: number): DeviceType {
  if (width < BREAKPOINTS.md) return "mobile";
  if (width < BREAKPOINTS.lg) return "tablet";
  if (width < BREAKPOINTS["2xl"]) return "desktop";
  return "large-desktop";
}

function getCurrentBreakpoint(width: number): BreakpointKey {
  if (width < BREAKPOINTS.sm) return "xs";
  if (width < BREAKPOINTS.md) return "sm";
  if (width < BREAKPOINTS.lg) return "md";
  if (width < BREAKPOINTS.xl) return "lg";
  if (width < BREAKPOINTS["2xl"]) return "xl";
  return "2xl";
}

function checkIsTouchDevice(): boolean {
  if (typeof window === "undefined") return false;
  return "ontouchstart" in window || navigator.maxTouchPoints > 0;
}

/** Notify React whenever the viewport changes size or orientation. */
function subscribeToViewport(onChange: () => void): () => void {
  window.addEventListener("resize", onChange);
  window.addEventListener("orientationchange", onChange);
  return () => {
    window.removeEventListener("resize", onChange);
    window.removeEventListener("orientationchange", onChange);
  };
}

/** Subscribe to a single media query. */
function subscribeToMediaQuery(query: string) {
  return (onChange: () => void) => {
    const mql = window.matchMedia(query);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  };
}

/**
 * Full responsive state.
 *
 * The snapshot is cached because `useSyncExternalStore` compares snapshots by
 * identity — returning a fresh object every call would loop forever.
 */
let cachedState: ResponsiveState | null = null;

const SERVER_STATE: ResponsiveState = {
  width: 0,
  height: 0,
  deviceType: "desktop",
  isMobile: false,
  isTablet: false,
  isDesktop: true,
  isLargeDesktop: false,
  orientation: "landscape",
  isTouchDevice: false,
  breakpoint: "lg",
};

function getResponsiveSnapshot(): ResponsiveState {
  const width = window.innerWidth;
  const height = window.innerHeight;

  if (cachedState && cachedState.width === width && cachedState.height === height) {
    return cachedState;
  }

  const deviceType = getDeviceType(width);
  cachedState = {
    width,
    height,
    deviceType,
    isMobile: deviceType === "mobile",
    isTablet: deviceType === "tablet",
    isDesktop: deviceType === "desktop",
    isLargeDesktop: deviceType === "large-desktop",
    orientation: height > width ? "portrait" : "landscape",
    isTouchDevice: checkIsTouchDevice(),
    breakpoint: getCurrentBreakpoint(width),
  };
  return cachedState;
}

export function useResponsive(): ResponsiveState {
  return React.useSyncExternalStore(subscribeToViewport, getResponsiveSnapshot, () => SERVER_STATE);
}

/** True below `breakpoint` (default: the `md` breakpoint, 768px). */
export function useIsMobile(breakpoint: number = BREAKPOINTS.md): boolean {
  const query = `(max-width: ${breakpoint - 1}px)`;
  return React.useSyncExternalStore(
    React.useMemo(() => subscribeToMediaQuery(query), [query]),
    () => window.matchMedia(query).matches,
    () => false
  );
}

export function useOrientation(): Orientation {
  return React.useSyncExternalStore(
    subscribeToViewport,
    () => (window.innerHeight > window.innerWidth ? "portrait" : "landscape"),
    () => "portrait" as const
  );
}

export function useIsTouchDevice(): boolean {
  return React.useSyncExternalStore(subscribeToViewport, checkIsTouchDevice, () => false);
}

/** True while the viewport is between `min` (inclusive) and `max` (exclusive). */
export function useBreakpoint(min: BreakpointKey, max?: BreakpointKey): boolean {
  const query = max
    ? `(min-width: ${BREAKPOINTS[min]}px) and (max-width: ${BREAKPOINTS[max] - 1}px)`
    : `(min-width: ${BREAKPOINTS[min]}px)`;

  return React.useSyncExternalStore(
    React.useMemo(() => subscribeToMediaQuery(query), [query]),
    () => window.matchMedia(query).matches,
    () => false
  );
}

export { getDeviceType, getCurrentBreakpoint };
export default useIsMobile;
