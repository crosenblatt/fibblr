import { placementDigits, runningTotals, toneFor, type HistoryMove } from "@/lib/game/standings";

type HistoryEntry = HistoryMove & { name: string; at: number };

export type Draft = {
  digits: number[];
  /** Score of the draft, or null while it is not a valid play. */
  score: number | null;
};

export type PreviousGame = {
  finishedAt: number;
  winnerGuestId: string | null;
  endedBy: "play" | "pass" | "swap" | "forfeit";
  players: { guestId: string; name: string; score: number }[];
};

function previousGameSummary(previousGame: PreviousGame, guestId: string): string {
  const you = previousGame.players.find((player) => player.guestId === guestId);
  const opponent = previousGame.players.find((player) => player.guestId !== guestId);
  const yourScore = you?.score ?? previousGame.players[0]?.score ?? 0;
  const theirScore = opponent?.score ?? previousGame.players[1]?.score ?? 0;
  const opponentName = opponent?.name ?? "Opponent";
  const forfeit = previousGame.endedBy === "forfeit" ? " by forfeit" : "";
  if (previousGame.winnerGuestId === null) {
    return `Last game ended in a draw, ${yourScore}–${theirScore}.`;
  }
  if (you && previousGame.winnerGuestId === you.guestId) {
    return `Last game: you won ${yourScore}–${theirScore}${forfeit}.`;
  }
  if (you) {
    return `Last game: ${opponentName} won ${theirScore}–${yourScore}${forfeit}.`;
  }
  const winner = previousGame.players.find(
    (player) => player.guestId === previousGame.winnerGuestId,
  );
  return winner
    ? `Last game: ${winner.name} won ${winner.score}–${
        previousGame.players.find((player) => player.guestId !== winner.guestId)
          ?.score ?? 0
      }${forfeit}.`
    : `Last game ended ${yourScore}–${theirScore}.`;
}

function Chips({
  digits,
  draft = false,
}: {
  digits: number[];
  draft?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1">
      {digits.map((digit, i) => (
        <span
          key={i}
          className={`flex h-7 w-6 items-center justify-center rounded-[3px] text-sm font-bold text-[#1a1612] ${
            draft ? "bg-[#fff3c9]" : "bg-[#fffaf0]"
          }`}
        >
          {digit}
        </span>
      ))}
    </div>
  );
}

function Row({
  tone,
  who,
  body,
  points,
  caption,
  draft = false,
}: {
  tone: "you" | "opp";
  who: string;
  body: React.ReactNode;
  points: string;
  caption?: string | null;
  draft?: boolean;
}) {
  return (
    <li
      className={`grid grid-cols-[6px_1fr_auto] items-center gap-3 border-b border-[#26332d] px-4 py-3 last:border-b-0 ${
        draft
          ? "bg-[#1a241f] outline-1 -outline-offset-4 outline-[#c8b48a] outline-dashed"
          : ""
      }`}
    >
      <span
        aria-hidden
        className={`h-full min-h-8 rounded ${tone === "you" ? "bg-[#c8b48a]" : "bg-[#7fb5a3]"}`}
      />
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="truncate text-[13px] text-[#cfc9bb]">{who}</span>
        {body}
      </div>
      <div className="text-right tabular-nums">
        <div
          className={`font-bold ${points.startsWith("+") ? "text-2xl" : "text-base"} leading-none`}
        >
          {points}
        </div>
        {caption ? (
          <div className="mt-1 text-[11px] text-[#b9b3a5]">{caption}</div>
        ) : null}
      </div>
    </li>
  );
}

export function ScoreHistory({
  history,
  guestId,
  players,
  status,
  draft,
  previousGame,
}: {
  history: HistoryEntry[];
  guestId: string;
  players: { guestId: string; score: number }[];
  status: string;
  draft: Draft | null;
  previousGame?: PreviousGame | null;
}) {
  // Totals are reconstructed from current scores, which only match the sum of
  // plays while the game is running (finished games add rack adjustments).
  const totals =
    status !== "active"
      ? null
      : runningTotals(
          history,
          Object.fromEntries(players.map((p) => [p.guestId, p.score])),
        );
  const entries = history.map((entry, i) => ({
    entry,
    index: i,
    total: totals?.[i] ?? null,
  }));
  entries.reverse();

  return (
    <section className="flex max-h-[28rem] min-h-40 flex-col rounded-[10px] border border-[#3d4a44] bg-[#121916]">
      <h2 className="flex items-center justify-between border-b border-[#3d4a44] px-4 py-3 text-sm font-semibold text-[#c8b48a]">
        <span>Move log</span>
        <span className="text-xs font-normal text-[#b9b3a5]">newest first</span>
      </h2>
      <ol className="flex-1 overflow-y-auto text-sm">
        {draft ? (
          <Row
            draft
            tone="you"
            who="You (draft)"
            body={<Chips draft digits={draft.digits} />}
            points={draft.score !== null ? `+${draft.score}` : "—"}
            caption={draft.score !== null ? "preview" : "not valid yet"}
          />
        ) : null}
        {entries.length === 0 && !draft && !previousGame ? (
          <li className="px-4 py-3 text-[#d7d1c4]">No plays yet.</li>
        ) : (
          entries.map(({ entry, total, index }) => {
            const who = entry.guestId === guestId ? "You" : entry.name;
            const tone = toneFor(players, guestId, entry.guestId);
            const caption = total === null ? null : `total ${total}`;
            const key = `${entry.at}-${entry.guestId}-${index}`;
            if (entry.kind === "play") {
              const digits = placementDigits(entry.placements);
              return (
                <Row
                  key={key}
                  tone={tone}
                  who={who}
                  body={<Chips digits={digits} />}
                  points={`+${entry.score}`}
                  caption={caption}
                />
              );
            }
            const verb =
              entry.kind === "pass"
                ? "passed"
                : entry.kind === "swap"
                  ? "swapped tiles"
                  : "forfeited";
            const short =
              entry.kind === "pass"
                ? "pass"
                : entry.kind === "swap"
                  ? "swap"
                  : "forfeit";
            return (
              <Row
                key={key}
                tone={tone}
                who={who}
                body={<span className="text-[#f4efe4]">{verb}</span>}
                points={short}
                caption={caption}
              />
            );
          })
        )}
        {previousGame ? (
          <Row
            tone="you"
            who="Previous game"
            body={
              <span className="text-[#f4efe4]">
                {previousGameSummary(previousGame, guestId)}
              </span>
            }
            points="result"
          />
        ) : null}
      </ol>
    </section>
  );
}
