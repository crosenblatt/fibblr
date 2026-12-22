"use client";

import { useState } from "react";
import { Board } from "@/components/Board";
import { BLANK, sortRackTiles, type BestPlay } from "@/lib/game";
import { judge, type Turn, type Verdict } from "@/lib/game/bot";
import { placementDigits } from "@/lib/game/standings";

const HEADLINES: Record<Verdict, string> = {
  best: "Best move",
  great: "Great move",
  good: "Decent, but there was better",
  missed: "Missed opportunity",
  none: "No play was possible",
};

function whatYouDid(turn: Turn): string {
  if (turn.kind === "pass") return "You passed.";
  if (turn.kind === "swap") return "You swapped tiles.";
  return `You played ${placementDigits(turn.placements).join("-")} for ${turn.score}.`;
}

/** `best` is undefined while the search is still running. */
export function CoachPanel({
  turn,
  best,
}: {
  turn: Turn;
  best: BestPlay | null | undefined;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-live="polite"
      className="rounded-[10px] border border-[var(--accent)] bg-[var(--surface)] px-4 py-3"
    >
      <h2 className="text-sm font-semibold text-[var(--accent)]">
        Coach:{" "}
        {best === undefined ? "Checking your move…" : HEADLINES[judge(turn.score, best)]}
      </h2>
      {best === undefined ? null : (
        <div className="mt-1 flex flex-col gap-1 text-sm">
          {best && best.score > turn.score ? (
            <>
              <p>
                {whatYouDid(turn)} You should have played{" "}
                {placementDigits(best.placements).join("-")} for {best.score} (+
                {best.score - turn.score}).
              </p>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen((value) => !value)}
                className="w-fit text-[var(--accent)] underline"
              >
                {open ? "Hide it" : "Show me"}
              </button>
              {open ? (
                <>
                  <p className="text-[var(--muted)]">
                    From a rack of{" "}
                    {sortRackTiles(turn.rack.map((digit) => ({ digit })))
                      .map(({ digit }) => (digit === BLANK ? "blank" : digit))
                      .join(", ")}
                    , the highlighted tiles below were the best play on the board as it
                    was before your move.
                  </p>
                  <div className="flex justify-center overflow-x-auto">
                    <Board
                      board={turn.board}
                      blanks={turn.blanks}
                      pending={best.placements.map((p, i) => ({ ...p, rackIndex: i }))}
                      selectedPending={null}
                      lastPlacements={[]}
                      canPlace={false}
                      canDrop={false}
                      onPlace={() => {}}
                      onDropTile={() => {}}
                      onPendingClick={() => {}}
                    />
                  </div>
                  <p className="text-xs text-[var(--muted)]">
                    Judged on points this turn only, not on strategy such as saving a
                    blank.
                  </p>
                </>
              ) : null}
            </>
          ) : (
            <p>
              {whatYouDid(turn)}{" "}
              {best ? "No play scored more." : "Nothing on your rack fit the board."}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
