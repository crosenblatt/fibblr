"use client";

import { useQuery } from "convex/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../../convex/_generated/api";
import { CoachPanel } from "@/components/CoachPanel";
import { PlayArea, type PlayActions, type PlayRoom } from "@/components/PlayArea";
import {
  forfeitMove,
  passMove,
  playMove,
  startGame,
  swapMove,
  type BestPlay,
  type EngineResult,
  type GameState,
} from "@/lib/game";
import { botTurn, turnOf, type Difficulty, type Turn } from "@/lib/game/bot";
import { normalizeSettings } from "@/lib/settings";

const YOU = "you";
const BOT = "bot";
/** Long enough to see your own move land before the bot answers. */
const BOT_DELAY_MS = 900;

const DIFFICULTIES: { id: Difficulty; label: string; description: string }[] = [
  { id: "easy", label: "Easy", description: "Takes low-scoring plays." },
  { id: "medium", label: "Medium", description: "Takes solid plays, not the best." },
  { id: "hard", label: "Hard", description: "Always takes the highest-scoring play." },
];

/** Search for plays off the main thread. `ranked` is undefined until it finishes. */
function useRankedPlays(turn: Turn | null) {
  const [result, setResult] = useState<{ turn: Turn; ranked: BestPlay[] } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!turn) return;
    const worker = new Worker(new URL("../lib/solverWorker.ts", import.meta.url));
    worker.onmessage = (event) => setResult({ turn, ranked: event.data });
    worker.onerror = () => setFailed(true);
    worker.postMessage({ board: turn.board, rack: turn.rack, blanks: turn.blanks });
    return () => worker.terminate();
  }, [turn]);

  return { ranked: turn && result?.turn === turn ? result.ranked : undefined, failed };
}

type Game = {
  state: GameState;
  history: PlayRoom["history"];
  /** Your latest turn, for the coach. */
  yourTurn: Turn | null;
};

function newGame(botFirst: boolean): Game {
  const seats = [
    { guestId: YOU, name: "You", score: 0, rack: [] },
    { guestId: BOT, name: "Bot", score: 0, rack: [] },
  ];
  return {
    state: startGame(botFirst ? seats.reverse() : seats),
    history: [],
    yourTurn: null,
  };
}

function record(game: Game, state: GameState): Game {
  const move = state.lastMove!;
  const name = state.players.find((p) => p.guestId === move.guestId)!.name;
  return {
    ...game,
    state,
    history: [...game.history, { ...move, name, at: Date.now() }],
  };
}

export function PracticeClient() {
  const [setup, setSetup] = useState<{
    difficulty: Difficulty;
    botFirst: boolean;
    id: number;
  } | null>(null);
  const [coach, setCoach] = useState(true);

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
        <div>
          <h1 className="text-2xl font-semibold">Practice</h1>
          <p className="text-sm text-[var(--muted)]">
            Played on your device. Nothing is saved, and leaving this page ends the game.
          </p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={coach}
              onChange={(event) => setCoach(event.target.checked)}
            />
            Coach feedback
          </label>
          {setup ? (
            <button
              type="button"
              onClick={() => setSetup(null)}
              className="rounded-md border border-[var(--border)] px-3 py-1.5 hover:bg-[var(--surface)]"
            >
              New game
            </button>
          ) : null}
        </div>
      </header>

      {setup ? (
        <PracticeGame
          key={setup.id}
          difficulty={setup.difficulty}
          botFirst={setup.botFirst}
          coach={coach}
        />
      ) : (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">Choose a difficulty</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {DIFFICULTIES.map(({ id, label, description }) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  setSetup({ difficulty: id, botFirst: Math.random() < 0.5, id: Date.now() })
                }
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 text-left hover:border-[var(--accent)]"
              >
                <span className="block font-semibold text-[var(--accent)]">{label}</span>
                <span className="text-sm text-[var(--muted)]">{description}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

function PracticeGame({
  difficulty,
  botFirst,
  coach,
}: {
  difficulty: Difficulty;
  botFirst: boolean;
  coach: boolean;
}) {
  // Read only, for the tile sorting preference.
  const currentUser = useQuery(api.users.current);
  const [game, setGame] = useState(() => newGame(botFirst));
  const [error, setError] = useState<string | null>(null);
  const { state, history, yourTurn } = game;

  const botTurnToSearch = useMemo(
    () =>
      state.status === "active" && state.turnGuestId === BOT
        ? turnOf(state, BOT, "play")
        : null,
    [state],
  );
  const bot = useRankedPlays(botTurnToSearch);
  const review = useRankedPlays(coach ? yourTurn : null);

  useEffect(() => {
    if (!bot.ranked) return;
    const ranked = bot.ranked;
    const timer = window.setTimeout(() => {
      const result = botTurn(state, BOT, ranked, difficulty);
      if (result.ok) setGame((current) => record(current, result.state));
      else setError(result.error);
    }, BOT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [bot.ranked, state, difficulty]);

  /** Apply one of your moves, keeping what you faced for the coach. */
  const move = useCallback(
    (result: EngineResult<{ state: GameState }>, turn: Turn | null) => {
      if (!result.ok) throw new Error(result.error);
      setGame((current) => ({ ...record(current, result.state), yourTurn: turn }));
    },
    [],
  );

  const actions: PlayActions = {
    submit: (placements) => {
      const result = playMove(state, YOU, placements);
      move(
        result,
        result.ok ? turnOf(state, YOU, "play", placements, result.score) : null,
      );
    },
    pass: () => move(passMove(state, YOU), turnOf(state, YOU, "pass")),
    swap: (digits) => move(swapMove(state, YOU, digits), turnOf(state, YOU, "swap")),
    forfeit: () => move(forfeitMove(state, YOU), null),
  };

  const room: PlayRoom = {
    ...state,
    bagCount: state.bag.length,
    history,
    previousGame: null,
    you: state.players.find((p) => p.guestId === YOU)!,
    // Your card and rack come first even when the bot opens.
    players: state.players.map((p) => ({
      guestId: p.guestId,
      name: p.name,
      score: p.score,
      rackCount: p.rack.length,
      isYou: p.guestId === YOU,
    })),
  };

  const label = DIFFICULTIES.find((d) => d.id === difficulty)!.label;
  const result =
    state.lastMove?.kind === "forfeit"
      ? "You forfeited."
      : state.winnerGuestId === YOU
        ? "You win."
        : "The bot wins.";

  return (
    <>
      <p className="text-sm text-[var(--muted)]">Bot difficulty: {label}</p>
      {state.status === "finished" ? (
        <p className="rounded-md bg-[var(--surface)] px-3 py-3">Game over. {result}</p>
      ) : null}
      {bot.failed ? (
        <p className="text-sm text-red-300">The bot stopped working. Start a new game.</p>
      ) : null}
      {review.failed ? (
        <p className="text-sm text-red-300">The coach could not check your move.</p>
      ) : null}
      <PlayArea
        guestId={YOU}
        room={room}
        actions={actions}
        error={error}
        setError={setError}
        autoSortTiles={normalizeSettings(currentUser?.settings).autoSortTiles}
        notice={
          coach && yourTurn ? (
            <CoachPanel
              // A new panel per turn of yours, so the bot's reply leaves it open.
              key={history.filter((move) => move.guestId === YOU).length}
              turn={yourTurn}
              best={review.ranked ? (review.ranked[0] ?? null) : undefined}
            />
          ) : null
        }
      />
    </>
  );
}
