"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Board } from "@/components/Board";
import { ScoreChart } from "@/components/ScoreChart";
import { TileFace } from "@/components/TileFace";
import {
  BLANK,
  boardBefore,
  missedOpportunities,
  sortRackTiles,
  summarize,
  type BestPlay,
  type Miss,
  type PlayerSummary,
  type RecapPlayer,
  type RecapTurn,
} from "@/lib/game";

export type Recap = {
  viewerId: string;
  finishedAt: number;
  winnerGuestId: string | null;
  players: RecapPlayer[];
  turns: RecapTurn[];
};

const CARD = "rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4";

/** Runs the best-play search in a worker. Null while it is still working. */
function useAnalysis(turns: RecapTurn[]) {
  const [result, setResult] = useState<{
    turns: RecapTurn[];
    analysis: (BestPlay | null)[] | null;
  } | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL("../lib/recapWorker.ts", import.meta.url));
    worker.onmessage = (event) => setResult({ turns, analysis: event.data });
    worker.onerror = () => setResult({ turns, analysis: null });
    worker.postMessage(turns);
    return () => worker.terminate();
  }, [turns]);

  const current = result?.turns === turns ? result : null;
  return { analysis: current?.analysis ?? null, failed: current?.analysis === null };
}

function percent(value: number | null): string {
  return value === null ? "–" : `${Math.round(value * 100)}%`;
}

function sequence(turn: { placements: { digit: number }[] }): string {
  return turn.placements.map((p) => p.digit).join("-");
}

function whatHappened(turn: RecapTurn): string {
  if (turn.kind === "pass") return "Passed";
  if (turn.kind === "swap") return "Swapped tiles";
  return `Played ${sequence(turn)} for ${turn.score}`;
}

export function RecapView({ recap }: { recap: Recap }) {
  const { players, turns, viewerId } = recap;
  // A live query hands back a new array on any change; the log itself is final.
  const key = JSON.stringify(turns);
  const stableTurns = useMemo(() => JSON.parse(key) as RecapTurn[], [key]);
  const { analysis, failed } = useAnalysis(stableTurns);
  const summaries = summarize(players, turns);
  const [missPlayer, setMissPlayer] = useState(viewerId);

  const winner = players.find((p) => p.guestId === recap.winnerGuestId);
  const forfeited = turns.at(-1)?.kind === "forfeit";
  const adjusted = summaries.some((s) => s.adjustment !== 0);

  const series = players.map((player) => {
    let total = 0;
    const values = [0];
    for (const turn of turns) {
      if (turn.guestId === player.guestId) total += turn.score;
      values.push(total);
    }
    if (adjusted) values.push(player.score);
    // Same colours as the game page: yours, then your opponent's.
    const color = player.guestId === viewerId ? "var(--you)" : "var(--opp)";
    return { name: player.name, color, values };
  });
  const labels = [
    "Start",
    ...turns.map((turn, i) => `Turn ${i + 1}`),
    ...(adjusted ? ["After leftover tiles"] : []),
  ];

  const mine = analysis ? missedOpportunities(turns, analysis, missPlayer) : null;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-16">
      <Link
        href="/"
        className="inline-flex items-center gap-2 self-start rounded-md border border-[var(--accent)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold text-[var(--accent)] hover:bg-[var(--background)]"
      >
        <span aria-hidden>←</span>
        Go back to lobby
      </Link>

      <header>
        <h1 className="text-2xl font-semibold">Game recap</h1>
        <p className="text-sm text-[var(--muted)]">
          {new Date(recap.finishedAt).toLocaleDateString()} ·{" "}
          {winner ? `${winner.name} won` : "Draw"}
          {forfeited ? " by forfeit" : ""} · kept for 30 days
        </p>
      </header>

      <section className={CARD}>
        <h2 className="mb-3 text-lg font-semibold">How it went</h2>
        <ScoreChart series={series} labels={labels} />
        {adjusted ? (
          <p className="mt-2 text-sm text-[var(--muted)]">
            Leftover tiles:{" "}
            {players
              .map((p, i) => {
                const n = summaries[i]!.adjustment;
                return `${p.name} ${n > 0 ? "+" : ""}${n}`;
              })
              .join(", ")}
          </p>
        ) : null}
      </section>

      <section className={CARD}>
        <h2 className="mb-3 text-lg font-semibold">Highlights</h2>
        <Highlights
          players={players}
          summaries={summaries}
          turns={turns}
          efficiency={players.map((p) =>
            analysis
              ? percent(missedOpportunities(turns, analysis, p.guestId).efficiency)
              : "…",
          )}
        />
      </section>

      <section className={CARD}>
        <h2 className="mb-1 text-lg font-semibold">Tiles you got</h2>
        <p className="mb-3 text-sm text-[var(--muted)]">
          Every tile dealt or drawn, including ones swapped away.
        </p>
        <TileCounts players={players} summaries={summaries} />
      </section>

      <section className={CARD}>
        <h2 className="mb-1 text-lg font-semibold">Missed opportunities</h2>
        <p className="mb-3 text-sm text-[var(--muted)]">
          The highest-scoring plays that were available. They don’t weigh strategy, such
          as saving a blank.
        </p>
        <div className="mb-3 flex gap-2">
          {players.map((player) => (
            <button
              key={player.guestId}
              type="button"
              aria-pressed={missPlayer === player.guestId}
              onClick={() => setMissPlayer(player.guestId)}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                missPlayer === player.guestId
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-[var(--border)] text-[var(--muted)]"
              }`}
            >
              {player.name}
            </button>
          ))}
        </div>
        {failed ? (
          <p className="text-sm text-red-300">Could not analyze this game.</p>
        ) : !mine ? (
          <p className="text-sm text-[var(--muted)]">Searching every turn for better plays…</p>
        ) : mine.misses.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Nothing missed.</p>
        ) : (
          <ol className="space-y-4">
            {mine.misses.map((miss) => (
              <MissCard key={miss.turn} miss={miss} turns={turns} />
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

function Highlights({
  players,
  summaries,
  turns,
  efficiency,
}: {
  players: RecapPlayer[];
  summaries: PlayerSummary[];
  turns: RecapTurn[];
  efficiency: string[];
}) {
  const rows: [string, (s: PlayerSummary, i: number) => string][] = [
    [
      "Best play",
      (s) => {
        if (s.bestTurn === null) return "–";
        const turn = turns[s.bestTurn]!;
        return `${turn.score} (${sequence(turn)})`;
      },
    ],
    ["Average per play", (s) => (s.plays ? s.averagePerPlay.toFixed(1) : "–")],
    ["Efficiency", (_, i) => efficiency[i]!],
    ["7-tile bonuses", (s) => String(s.bingos)],
    ["Passes", (s) => String(s.passes)],
    ["Swaps", (s) => String(s.swaps)],
  ];
  return (
    <>
      <table className="w-full table-fixed text-sm">
        <thead>
          <tr className="text-[var(--accent)]">
            <th className="py-1 text-left font-medium" />
            {players.map((p) => (
              <th key={p.guestId} className="truncate py-1 pl-3 text-right font-medium">
                {p.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-t border-[var(--border)]/70">
              <th className="py-1.5 text-left font-normal text-[var(--muted)]">{label}</th>
              {summaries.map((s, i) => (
                <td key={s.guestId} className="py-1.5 pl-3 text-right">
                  {value(s, i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-[var(--muted)]">
        Efficiency is the points you scored out of the most you could have scored on each
        turn.
      </p>
    </>
  );
}

function TileCounts({
  players,
  summaries,
}: {
  players: RecapPlayer[];
  summaries: PlayerSummary[];
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-center text-sm">
        <thead>
          <tr className="text-[var(--accent)]">
            <th className="text-left font-medium">Tile</th>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
              <th key={d} className="px-1 font-medium">
                {d}
              </th>
            ))}
            <th className="px-1 font-medium">Blank</th>
          </tr>
        </thead>
        <tbody>
          {players.map((player, i) => (
            <tr key={player.guestId} className="border-t border-[var(--border)]/70">
              <th className="max-w-24 truncate py-1.5 text-left font-normal text-[var(--muted)]">
                {player.name}
              </th>
              {summaries[i]!.tiles.map((count, digit) => (
                <td key={digit} className="px-1">
                  {count}
                </td>
              ))}
              <td className="px-1">{summaries[i]!.blanks}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MissCard({ miss, turns }: { miss: Miss; turns: RecapTurn[] }) {
  const [open, setOpen] = useState(false);
  const turn = turns[miss.turn]!;
  const { board, blanks } = boardBefore(turns, miss.turn);
  return (
    <li className="rounded-md border border-[var(--border)] p-3">
      <p className="text-sm font-medium">
        Turn {miss.turn + 1}: {miss.best.score} points were there{" "}
        <span className="text-[var(--accent)]">(+{miss.missed})</span>
      </p>
      <p className="text-sm text-[var(--muted)]">
        {whatHappened(turn)}. Best was {sequence(miss.best)}.
      </p>
      <div className="mt-2 flex flex-wrap gap-1" aria-label="Rack on that turn">
        {sortRackTiles(turn.rack.map((digit) => ({ digit }))).map(({ digit }, i) => (
          <span key={i} className="flex h-9 w-8 items-center justify-center">
            <TileFace digit={digit} blank={digit === BLANK} />
          </span>
        ))}
      </div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="mt-2 text-sm text-[var(--accent)] underline"
      >
        {open ? "Hide board" : "Show on board"}
      </button>
      {open ? (
        <div className="mt-2 overflow-x-auto">
          {/* The highlighted tiles are the play that was available. */}
          <Board
            board={board}
            blanks={blanks}
            pending={miss.best.placements.map((p, i) => ({ ...p, rackIndex: i }))}
            selectedPending={null}
            lastPlacements={[]}
            canPlace={false}
            canDrop={false}
            onPlace={() => {}}
            onDropTile={() => {}}
            onPendingClick={() => {}}
          />
          <p className="mt-1 text-xs text-[var(--muted)]">
            Highlighted tiles show the best play.
          </p>
        </div>
      ) : null}
    </li>
  );
}
