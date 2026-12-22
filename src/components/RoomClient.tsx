"use client";

import { useMutation, useQuery } from "convex/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { api } from "../../convex/_generated/api";
import { GameChat } from "@/components/GameChat";
import { PlayArea } from "@/components/PlayArea";
import { getSavedName, saveName } from "@/lib/guest";
import { normalizeSettings } from "@/lib/settings";

function emptySubscribe() {
  return () => {};
}

function useSavedName() {
  return useSyncExternalStore(emptySubscribe, getSavedName, () => "");
}

export function RoomClient({ code }: { code: string }) {
  const currentUser = useQuery(api.users.current);
  const savedName = useSavedName();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const displayName = name ?? (savedName || currentUser?.name || "");

  const joinRoom = useMutation(api.rooms.joinRoom);

  const room = useQuery(api.rooms.getRoom, { code });

  async function onJoin(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      saveName(displayName);
      await joinRoom({ code, name: displayName });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join.");
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  }

  if (room === undefined) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        Loading room…
      </main>
    );
  }

  if (room === null) {
    return (
      <main className="mx-auto flex max-w-lg flex-1 flex-col justify-center gap-3 px-6">
        <h1 className="text-2xl font-semibold">Room not found</h1>
        <p className="text-[var(--muted)]">
          The link is wrong or the room creator deleted it.
        </p>
        <Link className="text-[var(--accent)] underline" href="/">
          View your rooms
        </Link>
      </main>
    );
  }

  return (
    <RoomView
      code={code}
      guestId={room.viewerId}
      room={room}
      displayName={displayName}
      setName={setName}
      error={error}
      setError={setError}
      copied={copied}
      onJoin={onJoin}
      copyLink={copyLink}
      autoSortTiles={normalizeSettings(currentUser?.settings).autoSortTiles}
    />
  );
}

type RoomData = NonNullable<ReturnType<typeof useQuery<typeof api.rooms.getRoom>>>;

function RoomView({
  code,
  guestId,
  room,
  displayName,
  setName,
  error,
  setError,
  copied,
  onJoin,
  copyLink,
  autoSortTiles,
}: {
  code: string;
  guestId: string;
  room: RoomData;
  displayName: string;
  setName: (value: string) => void;
  error: string | null;
  setError: (value: string | null) => void;
  copied: boolean;
  onJoin: (event: React.FormEvent) => void;
  copyLink: () => void;
  autoSortTiles: boolean;
}) {
  const you = room.you ?? null;
  const isPlayer = Boolean(you);
  const router = useRouter();
  const deleteRoom = useMutation(api.rooms.deleteRoom);
  const submitMove = useMutation(api.rooms.submitMove);
  const pass = useMutation(api.rooms.pass);
  const swapTiles = useMutation(api.rooms.swapTiles);
  const forfeit = useMutation(api.rooms.forfeit);
  const rematch = useMutation(api.rooms.rematch);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rematching, setRematching] = useState(false);

  async function onDeleteRoom() {
    setDeleting(true);
    setError(null);
    try {
      await deleteRoom({ code });
      router.push("/");
    } catch (err) {
      setDeleting(false);
      setError(err instanceof Error ? err.message : "Could not delete the room.");
    }
  }

  async function onRematch() {
    setRematching(true);
    setError(null);
    try {
      await rematch({ code });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start a rematch.");
    } finally {
      setRematching(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
      <Link
        href="/"
        className="fixed top-3 left-3 z-50 inline-flex items-center gap-2 rounded-md border border-[var(--accent)] bg-[var(--surface)]/95 px-3 py-2 text-sm font-semibold text-[var(--accent)] shadow-md backdrop-blur hover:bg-[var(--background)]"
      >
        <span aria-hidden>←</span>
        Go back to lobby
      </Link>

      <header className="flex flex-wrap items-center justify-between gap-3 pt-10">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">Room</h1>
        </div>
        <div className="flex items-center gap-2 text-sm text-[var(--muted)]">
          <span>Persistent room</span>
          <button
            type="button"
            onClick={copyLink}
            className="rounded-md border border-[var(--border)] px-3 py-1.5 hover:bg-[var(--surface)]"
          >
            {copied ? "Copied" : "Copy invite link"}
          </button>
          {room.isOwner ? (
            confirmDelete ? (
              <>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void onDeleteRoom()}
                  className="rounded-md border border-red-400 px-3 py-1.5 text-red-300 disabled:opacity-50"
                >
                  {deleting ? "Deleting…" : "Confirm delete"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md border border-[var(--border)] px-3 py-1.5"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-red-300"
              >
                Delete room
              </button>
            )
          ) : null}
        </div>
      </header>

      {room.status === "lobby" && !isPlayer ? (
        <form onSubmit={onJoin} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={displayName}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={24}
            className="flex-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
            placeholder="Your name"
          />
          <button
            type="submit"
            className="rounded-md bg-[var(--accent)] px-4 py-2 font-medium text-[var(--accent-ink)]"
          >
            Join game
          </button>
        </form>
      ) : null}

      {room.status === "lobby" && isPlayer ? (
        <p className="text-sm text-[var(--muted)]">
          Share the invite link. The game starts when a second player joins.
        </p>
      ) : null}

      {room.status === "finished" ? (
        <div className="flex flex-col gap-3 rounded-md bg-[var(--surface)] px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Game over.{" "}
            {room.lastMove?.kind === "forfeit"
              ? `${room.players.find((p) => p.guestId === room.lastMove?.guestId)?.name ?? "A player"} forfeited. ${
                  room.winnerGuestId
                    ? `${room.players.find((p) => p.guestId === room.winnerGuestId)?.name ?? "A player"} wins.`
                    : "No winner."
                }`
              : room.winnerGuestId
                ? `${room.players.find((p) => p.guestId === room.winnerGuestId)?.name ?? "A player"} wins.`
                : "It's a draw."}
          </p>
          {isPlayer ? (
            <div className="flex shrink-0 gap-2">
              {room.recapGameId ? (
                <Link
                  href={`/recap/${room.recapGameId}`}
                  className="rounded-md border border-[var(--accent)] px-4 py-2 font-medium text-[var(--accent)]"
                >
                  View recap
                </Link>
              ) : null}
              <button
                type="button"
                disabled={rematching}
                onClick={() => void onRematch()}
                className="rounded-md bg-[var(--accent)] px-4 py-2 font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
              >
                {rematching ? "Starting…" : "Rematch"}
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <PlayArea
        guestId={guestId}
        room={room}
        actions={{
          submit: (placements) => submitMove({ code, placements }),
          pass: () => pass({ code }),
          swap: (digits) => swapTiles({ code, digits }),
          forfeit: () => forfeit({ code }),
        }}
        error={error}
        setError={setError}
        autoSortTiles={autoSortTiles}
        aside={<GameChat code={code} enabled={isPlayer} />}
      />
    </main>
  );
}
