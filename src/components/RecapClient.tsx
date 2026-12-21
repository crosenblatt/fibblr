"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { api } from "../../convex/_generated/api";
import { RecapView } from "@/components/RecapView";

export function RecapClient({ gameId }: { gameId: string }) {
  const recap = useQuery(api.recaps.get, { gameId });

  if (recap === undefined) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">Loading recap…</main>
    );
  }

  if (recap === null) {
    return (
      <main className="mx-auto flex max-w-lg flex-1 flex-col justify-center gap-3 px-6">
        <h1 className="text-2xl font-semibold">Recap not available</h1>
        <p className="text-[var(--muted)]">
          Recaps are kept for 30 days and are only visible to the two players.
        </p>
        <Link className="text-[var(--accent)] underline" href="/">
          Back to lobby
        </Link>
      </main>
    );
  }

  return <RecapView recap={recap} />;
}
