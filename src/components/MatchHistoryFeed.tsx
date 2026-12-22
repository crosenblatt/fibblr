"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";

function formatWhen(finishedAt: number): string {
  return new Date(finishedAt).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function resultLabel(result: "win" | "loss" | "draw"): string {
  if (result === "win") return "Win";
  if (result === "loss") return "Loss";
  return "Draw";
}

function resultClass(result: "win" | "loss" | "draw"): string {
  if (result === "win") return "text-[var(--you)]";
  if (result === "loss") return "text-[var(--opp)]";
  return "text-[var(--muted)]";
}

function endedByLabel(endedBy: "play" | "pass" | "swap" | "forfeit"): string {
  if (endedBy === "forfeit") return "forfeit";
  if (endedBy === "pass" || endedBy === "swap") return "scoreless finish";
  return "final play";
}

export function MatchHistoryFeed() {
  const history = useQuery(api.matchResults.listMine);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  const entries = history?.entries ?? [];

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (scroller.scrollHeight <= scroller.clientHeight) return;

    let frame = 0;
    const tick = () => {
      const max = scroller.scrollHeight - scroller.clientHeight;
      if (!paused && scroller.scrollTop < max) {
        // Integer steps: some browsers (notably Edge) ignore fractional scrollTop,
        // which made the old wrap-around loop hitch and restart.
        scroller.scrollTop = Math.min(max, scroller.scrollTop + 1);
      }
      if (scroller.scrollTop < max) {
        frame = window.requestAnimationFrame(tick);
      }
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [paused, entries.length]);

  if (history === undefined) {
    return (
      <section className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-2xl font-semibold">Your record</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">Loading match history…</p>
      </section>
    );
  }

  const { summary } = history;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Your record</h2>
          <p className="text-sm text-[var(--muted)]">
            All-time record, with your last {entries.length || 20} matches below.
          </p>
        </div>
        <p className="text-sm text-[var(--accent)]">
          {summary.wins}W · {summary.losses}L · {summary.draws}D
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]">
        {entries.length === 0 ? (
          <p className="p-6 text-center text-sm text-[var(--muted)]">
            Finish a game to start your scrolling match feed.
          </p>
        ) : (
          <div
            ref={scrollerRef}
            className="match-feed-mask h-56 overflow-y-auto"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <ul>
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 border-b border-[var(--border)]/70 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[var(--foreground)]">
                      vs {entry.opponentName}
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      {entry.yourScore}–{entry.opponentScore} ·{" "}
                      {endedByLabel(entry.endedBy)} · {formatWhen(entry.finishedAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {entry.recapGameId ? (
                      <Link
                        href={`/recap/${entry.recapGameId}`}
                        className="text-xs text-[var(--accent)] underline"
                      >
                        View recap
                      </Link>
                    ) : null}
                    <span
                      className={`text-xs font-semibold tracking-wide uppercase ${resultClass(entry.result)}`}
                    >
                      {resultLabel(entry.result)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
