"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";

interface AuthGuardProps {
  children: ReactNode;
  /** Rendered while the persisted session is still being read. */
  fallback?: ReactNode;
}

/**
 * Client-side guard for protected subtrees.
 *
 * Route protection proper lives in `proxy.ts` (middleware) — this only stops
 * protected UI from flashing if a session goes away mid-session.
 */
export function AuthGuard({ children, fallback = null }: AuthGuardProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}

export default AuthGuard;
