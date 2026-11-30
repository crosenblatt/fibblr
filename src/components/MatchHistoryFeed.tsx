"use client";

import { useQuery } from "convex/react";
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
  if (result === "win") return "text-emerald-300";
  if (result === "loss") return "text-red-300";
  return "text-[#d7d1c4]";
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
  const shouldAutoScroll = entries.length > 3;

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !shouldAutoScroll) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let frame = 0;
    const tick = () => {
      if (!paused) {
        scroller.scrollTop += 0.4;
        // Duplicated list: wrap at halfway for a seamless loop.
        const half = scroller.scrollHeight / 2;
        if (half > 0 && scroller.scrollTop >= half) {
          scroller.scrollTop -= half;
        }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [paused, shouldAutoScroll, entries.length]);

  if (history === undefined) {
    return (
      <section className="rounded-lg border border-[#3d4a44] bg-[#121916] p-5">
        <h2 className="text-2xl font-semibold">Your record</h2>
        <p className="mt-2 text-sm text-[#d7d1c4]">Loading match history…</p>
      </section>
    );
  }

  const { summary } = history;
  const feedItems = shouldAutoScroll ? [...entries, ...entries] : entries;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold">Your record</h2>
          <p className="text-sm text-[#d7d1c4]">
            All-time record, with your last {entries.length || 20} matches below.
          </p>
        </div>
        <p className="text-sm text-[#c8b48a]">
          {summary.wins}W · {summary.losses}L · {summary.draws}D
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-[#3d4a44] bg-[#121916]">
        {entries.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#d7d1c4]">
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
              {feedItems.map((entry, index) => (
                <li
                  key={`${entry.id}-${index}`}
                  className="flex items-center justify-between gap-3 border-b border-[#3d4a44]/70 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#f4efe4]">
                      vs {entry.opponentName}
                    </p>
                    <p className="text-xs text-[#d7d1c4]">
                      {entry.yourScore}–{entry.opponentScore} ·{" "}
                      {endedByLabel(entry.endedBy)} · {formatWhen(entry.finishedAt)}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-xs font-semibold tracking-wide uppercase ${resultClass(entry.result)}`}
                  >
                    {resultLabel(entry.result)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
