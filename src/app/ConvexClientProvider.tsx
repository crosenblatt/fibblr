"use client";

import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { type ReactNode, useMemo } from "react";
import { api } from "../../convex/_generated/api";
import { AuthBoundary } from "@/components/AuthBoundary";
import { ThemeSync } from "@/components/ThemeSync";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

export function ConvexClientProvider({ children }: { children: ReactNode }) {
  const client = useMemo(() => {
    if (!convexUrl) {
      return null;
    }
    return new ConvexReactClient(convexUrl);
  }, []);

  if (!client) {
    return (
      <div className="flex min-h-full flex-1 items-center justify-center p-8 text-center">
        <p className="max-w-md text-sm text-[var(--muted)]">
          Set <code className="font-mono text-[var(--accent)]">NEXT_PUBLIC_CONVEX_URL</code> after
          running <code className="font-mono text-[var(--accent)]">npx convex dev</code>, then
          restart the app.
        </p>
      </div>
    );
  }

  return (
    <ConvexAuthProvider
      client={client}
      api={{
        refreshSession: api.auth.refreshSession,
        signOut: api.auth.signOut,
        isAuthenticated: api.auth.isAuthenticated,
      }}
    >
      <ThemeSync />
      <AuthBoundary>{children}</AuthBoundary>
    </ConvexAuthProvider>
  );
}
