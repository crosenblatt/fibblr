"use client";

import Link from "next/link";

export type RoomSummary = {
  code: string;
  status: string;
  lastActivityAt: number;
  expiresAt: number | null;
  isOwner: boolean;
  yourTurn: boolean;
  turnPlayerName: string | null;
  players: string[];
};

type RoomListProps = {
  rooms: RoomSummary[];
  confirmDelete: string | null;
  deleting: string | null;
  onRequestDelete: (code: string | null) => void;
  onDelete: (code: string) => void;
};

export function RoomList({ rooms, ...actions }: RoomListProps) {
  const yourTurn = rooms.filter((room) => room.yourTurn);
  const others = rooms.filter((room) => !room.yourTurn);

  return (
    <div className="space-y-6">
      {yourTurn.length > 0 ? (
        <RoomGroup
          title="Your turn"
          count={yourTurn.length}
          accent
          rooms={yourTurn}
          {...actions}
        />
      ) : null}
      {others.length > 0 ? (
        <RoomGroup
          title={yourTurn.length > 0 ? "Waiting on others" : null}
          count={others.length}
          rooms={others}
          {...actions}
        />
      ) : null}
    </div>
  );
}

function RoomGroup({
  title,
  count,
  accent = false,
  rooms,
  ...actions
}: Omit<RoomListProps, "rooms"> & {
  title: string | null;
  count: number;
  accent?: boolean;
  rooms: RoomSummary[];
}) {
  return (
    <section aria-label={title ?? "Rooms"} className="space-y-3">
      {title ? (
        <h3
          className={`flex items-center gap-2 text-sm font-semibold tracking-[0.15em] uppercase ${
            accent ? "text-[var(--accent-soft)]" : "text-[var(--faint)]"
          }`}
        >
          {title}
          <span
            className={`rounded-full px-2 py-0.5 text-xs tracking-normal ${
              accent
                ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                : "border border-[var(--border)] text-[var(--faint)]"
            }`}
          >
            {count}
          </span>
        </h3>
      ) : null}
      <ul className="space-y-3">
        {rooms.map((room) => (
          <RoomCard key={room.code} room={room} {...actions} />
        ))}
      </ul>
    </section>
  );
}

function RoomCard({
  room,
  confirmDelete,
  deleting,
  onRequestDelete,
  onDelete,
}: Omit<RoomListProps, "rooms"> & { room: RoomSummary }) {
  const highlighted = room.yourTurn;
  return (
    <li
      className={`relative flex flex-col gap-3 overflow-hidden rounded-md border p-4 sm:flex-row sm:items-center sm:justify-between ${
        highlighted
          ? "your-turn-card border-[var(--accent)] bg-[var(--turn-card)] pl-5 shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent)_35%,transparent),0_0_24px_color-mix(in_srgb,var(--accent)_18%,transparent)]"
          : "border-[var(--border)] bg-[var(--surface)]"
      }`}
    >
      {highlighted ? (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1.5 bg-[var(--accent)]"
        />
      ) : null}
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/room/${room.code}`}
            className={`font-medium hover:text-[var(--accent)] ${
              highlighted ? "text-lg text-[var(--foreground)]" : "text-[var(--foreground)]"
            }`}
          >
            {room.players.length > 1
              ? room.players.join(" vs ")
              : "Waiting for opponent"}
          </Link>
          <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs text-[var(--accent)]">
            {room.isOwner ? "Created by you" : "Joined"}
          </span>
          {room.status === "active" && room.turnPlayerName ? (
            highlighted ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)] bg-[var(--accent)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-ink)]">
                <span
                  aria-hidden="true"
                  className="your-turn-dot h-2 w-2 rounded-full bg-[var(--background)]"
                />
                Your turn
              </span>
            ) : (
              <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs font-semibold text-[var(--muted)]">
                {`${room.turnPlayerName}'s turn`}
              </span>
            )
          ) : null}
        </div>
        <p className="mt-1 text-sm capitalize text-[var(--muted)]">
          {room.status} · Last activity{" "}
          {new Date(room.lastActivityAt).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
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
          className={
            highlighted
              ? "rounded-md bg-[var(--accent-soft)] px-4 py-2 text-sm font-semibold text-[var(--accent-ink)] shadow hover:bg-[var(--accent-soft)]"
              : "rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-medium text-[var(--foreground)] hover:border-[var(--accent)]"
          }
        >
          {highlighted ? "Play now" : "Open"}
        </Link>
        {room.isOwner ? (
          confirmDelete === room.code ? (
            <>
              <button
                type="button"
                disabled={deleting === room.code}
                onClick={() => onDelete(room.code)}
                className="rounded-md border border-red-400 px-3 py-1.5 text-sm text-red-300 disabled:opacity-50"
              >
                {deleting === room.code ? "Deleting…" : "Confirm delete"}
              </button>
              <button
                type="button"
                onClick={() => onRequestDelete(null)}
                className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(room.code)}
              className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm text-[var(--muted)]"
            >
              Delete
            </button>
          )
        ) : null}
      </div>
    </li>
  );
}
