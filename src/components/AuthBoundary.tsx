"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import {
  useOauth,
  useSignInWithGoogle,
} from "@convex-dev/auth/methods/google/react";
import { useConvexAuth, useQuery } from "convex/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { api } from "../../convex/_generated/api";
import { TurnTitle } from "@/components/TurnTitle";
import { WhatsNew } from "@/components/WhatsNew";

function authErrorMessage(error: string): string {
  switch (error) {
    case "ACCESS_DENIED":
      return "Google sign-in was cancelled.";
    case "EXPIRED":
      return "That sign-in attempt expired. Please try again.";
    case "INVALID_FLOW":
      return "That sign-in link is no longer valid. Please try again.";
    default:
      return "Google sign-in failed. Please try again.";
  }
}

function SignInScreen() {
  const { signIn } = useSignInWithGoogle(api.auth);
  const { flowError } = useOauth();
  const [pending, setPending] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  async function onSignIn() {
    setPending(true);
    setStartError(null);
    const result = await signIn();
    if (result.status === "error") {
      setStartError("Could not start Google sign-in. Please try again.");
      setPending(false);
    }
  }

  const error = startError ?? (flowError ? authErrorMessage(flowError.error) : null);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-6 py-16">
      <div className="space-y-3">
        <p className="text-sm tracking-[0.2em] text-[var(--accent)] uppercase">
          Number tiles, Fibonacci words
        </p>
        <h1 className="text-5xl font-semibold tracking-tight">Fibblr</h1>
        <WhatsNew />
        <p className="leading-7 text-[var(--muted)]">
          Sign in to create a game, invite a friend, and keep your session
          secure across refreshes.
        </p>
      </div>
      <button
        type="button"
        disabled={pending}
        onClick={() => void onSignIn()}
        className="flex items-center justify-center gap-3 rounded-md bg-[var(--tile)] px-4 py-3 font-medium text-[var(--tile-ink)] shadow-sm hover:bg-white disabled:opacity-60"
      >
        <span aria-hidden className="text-lg font-semibold">
          G
        </span>
        {pending ? "Opening Google…" : "Sign in with Google"}
      </button>
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
    </main>
  );
}

function AccountStatus() {
  const currentUser = useQuery(api.users.current);
  const { signOut } = useAuthActions();
  const [pending, setPending] = useState(false);

  async function onSignOut() {
    setPending(true);
    try {
      await signOut();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed top-3 right-3 z-50 flex items-center gap-2 rounded-md border border-[var(--border)] bg-[var(--surface)]/95 px-2 py-1.5 text-xs shadow-md backdrop-blur">
      <span className="max-w-32 truncate text-[var(--muted)]">
        {currentUser?.name ?? "Signed in"}
      </span>
      <Link
        href="/settings"
        className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--background)]"
      >
        Settings
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => void onSignOut()}
        className="rounded border border-[var(--border)] px-2 py-1 hover:bg-[var(--background)] disabled:opacity-50"
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
    </div>
  );
}

export function AuthBoundary({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const pathname = usePathname();
  const publicNotes = pathname === "/whats-new";

  if (isLoading && !publicNotes) {
    return (
      <main className="flex flex-1 items-center justify-center p-8 text-[var(--muted)]">
        Restoring session…
      </main>
    );
  }

  if (!isAuthenticated && !publicNotes) {
    return <SignInScreen />;
  }

  if (!isAuthenticated) {
    return children;
  }

  return (
    <>
      <AccountStatus />
      <TurnTitle />
      {children}
    </>
  );
}
