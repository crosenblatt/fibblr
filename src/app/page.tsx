"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MatchHistoryFeed } from "@/components/MatchHistoryFeed";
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
        <p className="text-sm tracking-[0.2em] text-[#c8b48a] uppercase">
          Number tiles, Fibonacci words
        </p>
        <h1 className="text-5xl font-semibold tracking-tight">Fibblr</h1>
        <p className="text-base leading-7 text-[#d7d1c4]">
          Play on a 15×15 Scrabble board with digits 0–9. A legal word is a
          Fibonacci sequence of 3 or more tiles, wrapping with modulo 10. A
          two-tile play is legal if the digits differ by exactly 1 (9 and 0
          wrap). Two blank tiles are wild (pick a digit when you play them;
          they score 0). Active rooms stay until their creator deletes them.
          Finished games are removed after one hour unless someone starts a
          rematch.
        </p>
      </div>

      <MatchHistoryFeed />

      <section className="grid gap-6 rounded-lg border border-[#3d4a44] bg-[#121916] p-5 sm:grid-cols-[1fr_auto] sm:items-end">
        <form onSubmit={onCreate} className="contents">
          <div className="flex flex-col gap-2">
            <label className="text-sm text-[#c8b48a]" htmlFor="name">
              Your player name
            </label>
            <input
              id="name"
              value={displayName}
              onChange={(event) => setName(event.target.value)}
              maxLength={24}
              required
              className="rounded-md border border-[#3d4a44] bg-[#1b2420] px-3 py-2 text-[#f4efe4] outline-none focus:border-[#c8b48a]"
              placeholder="Ada"
            />
          </div>
          <button
            type="submit"
            disabled={pending || rooms === undefined || atRoomLimit}
            className="rounded-md bg-[#c8b48a] px-4 py-2.5 font-medium text-[#1b2420] hover:bg-[#dcc59a] disabled:opacity-60"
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
            <p className="text-sm text-[#d7d1c4]">
              Rooms you created or joined. {rooms?.length ?? 0}/10 memberships used.
            </p>
          </div>
        </div>

        {rooms === undefined ? (
          <p className="rounded-md border border-[#3d4a44] p-4 text-[#d7d1c4]">
            Loading rooms…
          </p>
        ) : rooms.length === 0 ? (
          <p className="rounded-md border border-dashed border-[#3d4a44] p-6 text-center text-[#d7d1c4]">
            You haven’t created or joined any rooms yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {rooms.map((room) => (
              <li
                key={room.code}
                className="flex flex-col gap-3 rounded-md border border-[#3d4a44] bg-[#121916] p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/room/${room.code}`}
                      className="font-medium text-[#f4efe4] hover:text-[#c8b48a]"
                    >
                      {room.players.length > 1
                        ? room.players.join(" vs ")
                        : "Waiting for opponent"}
                    </Link>
                    <span className="rounded-full border border-[#3d4a44] px-2 py-0.5 text-xs text-[#c8b48a]">
                      {room.isOwner ? "Created by you" : "Joined"}
                    </span>
                    {room.status === "active" && room.turnPlayerName ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${
                          room.yourTurn
                            ? "border-[#c8b48a] bg-[#c8b48a]/15 text-[#c8b48a]"
                            : "border-[#3d4a44] text-[#d7d1c4]"
                        }`}
                      >
                        {room.yourTurn
                          ? "Your turn"
                          : `${room.turnPlayerName}'s turn`}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-sm capitalize text-[#d7d1c4]">
                    {room.status} · Last activity{" "}
                    {new Date(room.lastActivityAt).toLocaleDateString()}
                    {room.status === "finished" && room.expiresAt
                      ? ` · Removes ${new Date(room.expiresAt).toLocaleTimeString([], {
                          hour: "numeric",
                          minute: "2-digit",
                        })}`
                      : ""}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Link
                    href={`/room/${room.code}`}
                    className="rounded-md bg-[#c8b48a] px-3 py-1.5 text-sm font-medium text-[#1b2420]"
                  >
                    Open
                  </Link>
                  {room.isOwner ? (
                    confirmDelete === room.code ? (
                      <>
                        <button
                          type="button"
                          disabled={deleting === room.code}
                          onClick={() => void onDelete(room.code)}
                          className="rounded-md border border-red-400 px-3 py-1.5 text-sm text-red-300 disabled:opacity-50"
                        >
                          {deleting === room.code ? "Deleting…" : "Confirm delete"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(null)}
                          className="rounded-md border border-[#3d4a44] px-3 py-1.5 text-sm"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(room.code)}
                        className="rounded-md border border-[#3d4a44] px-3 py-1.5 text-sm text-[#d7d1c4]"
                      >
                        Delete
                      </button>
                    )
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
