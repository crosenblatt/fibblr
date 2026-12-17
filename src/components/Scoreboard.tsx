import {
  draftOutlook,
  placementDigits,
  standingText,
  type HistoryMove,
} from "@/lib/game/standings";

type Player = {
  guestId: string;
  name: string;
  score: number;
  rackCount: number;
  isYou?: boolean;
};

type Props = {
  players: Player[];
  status: string;
  turnGuestId: string | null;
  winnerGuestId: string | null;
  lastMove: HistoryMove | null;
  bagCount: number;
  /** Score of the valid, unsubmitted draft on the board, if any. */
  draftScore: number | null;
};

function label(player: Player): string {
  return player.isYou ? "You" : player.name;
}

function lastMoveNote(
  player: Player,
  lastMove: HistoryMove | null,
): string | null {
  if (!lastMove || lastMove.guestId !== player.guestId) return null;
  if (lastMove.kind === "pass") return "passed last turn";
  if (lastMove.kind === "swap") return "swapped last turn";
  if (lastMove.kind === "forfeit") return "forfeited";
  const sequence = placementDigits(lastMove.placements).join("-");
  return sequence ? `last play ${sequence}` : null;
}

function PlayerCard({
  player,
  tone,
  status,
  turnGuestId,
  winnerGuestId,
  lastMove,
  draftScore,
  className,
}: {
  player: Player;
  tone: "you" | "opp";
  status: string;
  turnGuestId: string | null;
  winnerGuestId: string | null;
  lastMove: HistoryMove | null;
  draftScore: number | null;
  className: string;
}) {
  const active = status === "active" && player.guestId === turnGuestId;
  const winner = status === "finished" && player.guestId === winnerGuestId;
  const delta =
    lastMove && lastMove.kind === "play" && lastMove.guestId === player.guestId
      ? lastMove.score
      : null;
  const note = lastMoveNote(player, lastMove);
  const projected =
    player.isYou && draftScore !== null ? player.score + draftScore : null;
  return (
    <div
      className={`flex min-w-0 flex-col gap-1 rounded-[10px] border bg-[#121916] px-3 py-2.5 sm:px-5 sm:py-4 ${
        active ? "border-[#c8b48a] ring-1 ring-[#c8b48a]" : "border-[#3d4a44]"
      } ${className}`}
    >
      <div className="flex items-center justify-between gap-2 text-sm font-semibold sm:text-base">
        <span className="truncate">
          {player.name}
          {player.isYou ? " (you)" : ""}
        </span>
        {active || winner ? (
          <span className="shrink-0 text-[10px] font-semibold tracking-wide text-[#c8b48a] uppercase sm:text-xs">
            {winner ? "Winner" : player.isYou ? "Your turn" : "Their turn"}
          </span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
        <span className="text-4xl leading-none font-bold sm:text-6xl">
          {player.score}
        </span>
        {delta !== null ? (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold sm:text-base ${
              tone === "you"
                ? "bg-[#c8b48a] text-[#1b2420]"
                : "bg-[#2c4a40] text-[#cdeadd]"
            }`}
          >
            +{delta}
          </span>
        ) : null}
        {projected !== null ? (
          <span className="basis-full text-[13px] font-semibold text-[#c8b48a] sm:basis-auto sm:text-xl">
            → {projected} if played
          </span>
        ) : null}
      </div>
      <p className="text-xs text-[#b9b3a5] sm:text-[13px]">
        {player.rackCount} tiles
        <span className="hidden sm:inline"> on rack</span>
        {note ? ` · ${note}` : ""}
      </p>
    </div>
  );
}

export function Scoreboard({
  players,
  status,
  turnGuestId,
  winnerGuestId,
  lastMove,
  bagCount,
  draftScore,
}: Props) {
  // The viewer's own card comes first.
  const ordered = [...players].sort(
    (a, b) => Number(Boolean(b.isYou)) - Number(Boolean(a.isYou)),
  );
  const [first, second] = ordered;
  const showBag = status !== "lobby";
  const two = first && second && status !== "lobby";

  let verdict: string | null = null;
  if (two && status === "finished") {
    // The result can differ from the score lead (e.g. a forfeit), so use the winner.
    const winner = ordered.find((p) => p.guestId === winnerGuestId);
    verdict = winner ? `${label(winner)} won` : "It's a draw";
  } else if (two) {
    verdict =
      first.isYou && draftScore !== null
        ? draftOutlook(first.score, second.score, draftScore)
        : standingText(
            { name: label(first), score: first.score, isYou: first.isYou },
            { name: label(second), score: second.score, isYou: second.isYou },
          );
  }
  const draft = first?.isYou && draftScore !== null ? draftScore : 0;
  const max = two ? Math.max(1, first.score + draft, second.score) : 1;
  const pct = (n: number) => `${Math.min(100, (n / max) * 100)}%`;

  return (
    <section aria-label="Scoreboard" className="flex flex-col gap-3">
      <div
        className={`grid grid-cols-2 gap-2 ${
          showBag ? "sm:grid-cols-[1fr_auto_1fr]" : "sm:grid-cols-2"
        } sm:gap-3.5`}
      >
        {first ? (
          <PlayerCard
            player={first}
            tone="you"
            status={status}
            turnGuestId={turnGuestId}
            winnerGuestId={winnerGuestId}
            lastMove={lastMove}
            draftScore={draftScore}
            className="order-1"
          />
        ) : null}
        {showBag ? (
          <div className="order-3 col-span-2 flex items-baseline justify-center gap-1.5 text-xs tracking-wide text-[#b9b3a5] uppercase sm:order-2 sm:col-span-1 sm:w-28 sm:flex-col sm:items-center sm:justify-center sm:gap-0.5">
            <span>Bag</span>
            <b className="text-base text-[#f4efe4] sm:text-3xl">{bagCount}</b>
            <span>tiles</span>
          </div>
        ) : null}
        {second ? (
          <PlayerCard
            player={second}
            tone="opp"
            status={status}
            turnGuestId={turnGuestId}
            winnerGuestId={winnerGuestId}
            lastMove={lastMove}
            draftScore={draftScore}
            className="order-2 sm:order-3"
          />
        ) : (
          <div className="order-2 flex items-center rounded-[10px] border border-dashed border-[#3d4a44] px-4 py-3 text-sm text-[#d7d1c4] sm:order-3">
            Waiting for opponent…
          </div>
        )}
      </div>

      {two ? (
        <div className="grid grid-cols-[3.5rem_1fr] items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-[#3d4a44] bg-[#121916] px-3 py-3 text-xs text-[#cfc9bb] sm:grid-cols-[4.5rem_1fr] sm:px-5 sm:text-[13px]">
          <span className="flex min-w-0 gap-1">
            <span className="truncate">{label(first)}</span>
            <span className="shrink-0">{first.score}</span>
          </span>
          <div
            aria-hidden
            className="flex h-3 overflow-hidden rounded-full bg-[#243029]"
          >
            <i
              className="block bg-[#c8b48a]"
              style={{ width: pct(first.score) }}
            />
            {draft > 0 ? (
              <i
                className="block"
                style={{
                  width: pct(draft),
                  background:
                    "repeating-linear-gradient(45deg,#c8b48a 0 4px,#8a7a55 4px 8px)",
                }}
              />
            ) : null}
          </div>
          <span className="flex min-w-0 gap-1">
            <span className="truncate">{label(second)}</span>
            <span className="shrink-0">{second.score}</span>
          </span>
          <div
            aria-hidden
            className="flex h-3 overflow-hidden rounded-full bg-[#243029]"
          >
            <i
              className="block bg-[#7fb5a3]"
              style={{ width: pct(second.score) }}
            />
          </div>
          <p className="col-span-2 pt-1 text-[13px] text-[#f4efe4] sm:text-sm">
            {verdict}
          </p>
        </div>
      ) : null}
    </section>
  );
}
