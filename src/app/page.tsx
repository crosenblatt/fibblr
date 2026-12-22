"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MatchHistoryFeed } from "@/components/MatchHistoryFeed";
import { RoomList } from "@/components/RoomList";
import { TileCounts } from "@/components/TileCounts";
import { WhatsNew } from "@/components/WhatsNew";
import { getSavedName, saveName } from "@/lib/guest";

function useSavedName() {
  return useSyncExternalStore(
    () => () => {},
    getSavedName,
    () => "",
  );
}

export default function HomePage() {
  return <HomeClient />;
}

function HomeClient() {
  const router = useRouter();
  const createRoom = useMutation(api.rooms.createRoom);
  const deleteRoom = useMutation(api.rooms.deleteRoom);
  const currentUser = useQuery(api.users.current);
  const rooms = useQuery(api.rooms.listMine);
  const savedName = useSavedName();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const displayName = name ?? (savedName || currentUser?.name || "");
  const atRoomLimit = rooms !== undefined && rooms.length >= 10;

  async function onCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      saveName(displayName);
      const { code } = await createRoom({ name: displayName });
      router.push(`/room/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a room.");
      setPending(false);
    }
  }

  async function onDelete(code: string) {
    setDeleting(code);
    setError(null);
    try {
      await deleteRoom({ code });
      setConfirmDelete(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the room.");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-10 px-6 py-16">
      <div className="space-y-3 pt-8">
        <p className="text-sm tracking-[0.2em] text-[var(--accent)] uppercase">
          Number tiles, Fibonacci words
        </p>
        <h1 className="text-5xl font-semibold tracking-tight">Fibblr</h1>
        <WhatsNew />
        <p className="text-base leading-7 text-[var(--muted)]">
          Play on a 15×15 Scrabble board with digits 0–9. A legal word is a
          Fibonacci sequence of 3 or more tiles, wrapping with modulo 10. A
          two-tile play is legal if the digits differ by exactly 1 (9 and 0
          wrap). Two blank tiles are wild (pick a digit when you play them;
          they score 0). Active rooms stay until their creator deletes them.
          Finished games are removed after one hour unless someone starts a
          rematch. Game recaps are kept for 30 days.
        </p>
        <div className="text-sm text-[var(--muted)]">
          <TileCounts />
        </div>
      </div>

      <section className="flex flex-col gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold">Practice against a bot</h2>
          <p className="text-sm text-[var(--muted)]">
            Three difficulties, with feedback on your moves. Nothing is saved.
          </p>
        </div>
        <Link
          href="/practice"
          className="shrink-0 rounded-md border border-[var(--accent)] px-4 py-2.5 text-center font-medium text-[var(--accent)] hover:bg-[var(--background)]"
        >
          Practice
        </Link>
      </section>

      <MatchHistoryFeed />

      <section className="grid gap-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <form onSubmit={onCreate} className="contents">
          <div className="flex flex-col gap-2">
            <label className="text-sm text-[var(--accent)]" htmlFor="name">
              Your player name
            </label>
            <input
              id="name"
              value={displayName}
              onChange={(event) => setName(event.target.value)}
              maxLength={24}
              required
              className="rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[var(--foreground)] outline-none focus:border-[var(--accent)]"
              placeholder="Ada"
            />
          </div>
          <button
            type="submit"
            disabled={pending || rooms === undefined || atRoomLimit}
            className="rounded-md bg-[var(--accent)] px-4 py-2.5 font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {pending ? "Creating…" : "Create room"}
          </button>
        </form>
        {atRoomLimit ? (
          <p className="text-sm text-amber-200 sm:col-span-2">
            You are already a member of 10 rooms. Delete an owned room before
            creating or joining another.
          </p>
        ) : null}
        {error ? <p className="text-sm text-red-300 sm:col-span-2">{error}</p> : null}
      </section>

      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">Your rooms</h2>
            <p className="text-sm text-[var(--muted)]">
              Rooms you created or joined. {rooms?.length ?? 0}/10 memberships used.
            </p>
          </div>
        </div>

        {rooms === undefined ? (
          <p className="rounded-md border border-[var(--border)] p-4 text-[var(--muted)]">
            Loading rooms…
          </p>
        ) : rooms.length === 0 ? (
          <p className="rounded-md border border-dashed border-[var(--border)] p-6 text-center text-[var(--muted)]">
            You haven’t created or joined any rooms yet.
          </p>
        ) : (
          <RoomList
            rooms={rooms}
            confirmDelete={confirmDelete}
            deleting={deleting}
            onRequestDelete={setConfirmDelete}
            onDelete={(code) => void onDelete(code)}
          />
        )}
      </section>
    </main>
  );
}
