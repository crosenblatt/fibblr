import { describe, expect, it } from "vitest";
import {
  deriveTileOwners,
  draftOutlook,
  runningTotals,
  standingText,
  placementDigits,
  sortPlacements,
  statusText,
  toneFor,
  type HistoryMove,
} from "./standings";

const play = (
  guestId: string,
  score: number,
  cells: [number, number, number][],
): HistoryMove => ({
  guestId,
  kind: "play",
  score,
  placements: cells.map(([row, col, digit]) => ({ row, col, digit })),
});
const idle = (
  guestId: string,
  kind: "pass" | "swap" | "forfeit",
): HistoryMove => ({
  guestId,
  kind,
  score: 0,
  placements: [],
});

describe("toneFor", () => {
  const players = [{ guestId: "a" }, { guestId: "b" }];
  it("makes the viewer 'you' and the other seat 'opp'", () => {
    expect(toneFor(players, "a", "a")).toBe("you");
    expect(toneFor(players, "a", "b")).toBe("opp");
    expect(toneFor(players, "b", "a")).toBe("opp");
  });
  it("gives spectators two distinct colours by seat", () => {
    expect(toneFor(players, "spectator", "a")).toBe("you");
    expect(toneFor(players, "spectator", "b")).toBe("opp");
  });
});

describe("deriveTileOwners", () => {
  it("maps each played cell to its player and ignores non-plays", () => {
    const owners = deriveTileOwners([
      play("a", 24, [
        [7, 7, 3],
        [7, 8, 5],
      ]),
      idle("b", "swap"),
      play("b", 20, [[7, 9, 8]]),
    ]);
    expect(owners.get("7,7")).toBe("a");
    expect(owners.get("7,9")).toBe("b");
    expect(owners.size).toBe(3);
  });
  it("is empty for an empty history", () => {
    expect(deriveTileOwners([]).size).toBe(0);
  });
});

describe("runningTotals", () => {
  it("reconstructs totals from current scores", () => {
    const history = [
      play("a", 24, []),
      play("b", 20, []),
      idle("a", "swap"),
      play("b", 28, []),
    ];
    expect(runningTotals(history, { a: 24, b: 48 })).toEqual([24, 20, 24, 48]);
  });
  it("stays correct when older entries were trimmed", () => {
    // Real scores include 100 points from trimmed history.
    const history = [play("a", 10, []), play("b", 5, [])];
    expect(runningTotals(history, { a: 110, b: 55 })).toEqual([110, 55]);
  });
  it("handles an empty history", () => {
    expect(runningTotals([], { a: 0 })).toEqual([]);
  });
});

describe("standingText", () => {
  it("describes ties and leads", () => {
    expect(
      standingText({ name: "You", score: 5 }, { name: "Maya", score: 5 }),
    ).toBe("Tied at 5");
    expect(
      standingText({ name: "You", score: 24 }, { name: "Maya", score: 48 }),
    ).toBe("Maya leads by 24");
    expect(
      standingText({ name: "Sam", score: 50, isYou: true }, { name: "Maya", score: 48 }),
    ).toBe("You lead by 2");
  });
});

describe("draftOutlook", () => {
  it("covers ahead, tie and behind", () => {
    expect(draftOutlook(24, 48, 38)).toBe(
      "This draft is worth +38, which would put you 14 ahead.",
    );
    expect(draftOutlook(24, 48, 24)).toBe(
      "This draft is worth +24, which would tie the game.",
    );
    expect(draftOutlook(24, 48, 10)).toBe(
      "This draft is worth +10, which would leave you 14 behind.",
    );
  });
  it("handles a zero-point draft", () => {
    expect(draftOutlook(10, 10, 0)).toBe(
      "This draft is worth +0, which would tie the game.",
    );
  });
});

describe("statusText", () => {
  const base = {
    status: "active",
    players: [
      { guestId: "a", name: "Sam" },
      { guestId: "b", name: "Maya" },
    ],
  };
  it("is null outside an active game", () => {
    expect(
      statusText(
        { ...base, status: "lobby", turnGuestId: null, lastMove: null },
        "a",
      ),
    ).toBeNull();
  });
  it("covers the first turn", () => {
    expect(statusText({ ...base, turnGuestId: "a", lastMove: null }, "a")).toBe(
      "Your turn.",
    );
    expect(statusText({ ...base, turnGuestId: "b", lastMove: null }, "a")).toBe(
      "Waiting for Maya.",
    );
  });
  it("describes the opponent's play and your turn", () => {
    const lastMove = play("b", 28, [
      [5, 9, 3],
      [6, 9, 5],
    ]);
    expect(statusText({ ...base, turnGuestId: "a", lastMove }, "a")).toBe(
      "Maya scored 28 with 3-5. Your turn.",
    );
  });
  it("describes your own move and the wait", () => {
    const lastMove = idle("a", "pass");
    expect(statusText({ ...base, turnGuestId: "b", lastMove }, "a")).toBe(
      "You passed. Waiting for Maya.",
    );
  });
  it("handles swaps and spectators", () => {
    expect(
      statusText(
        { ...base, turnGuestId: "a", lastMove: idle("b", "swap") },
        "x",
      ),
    ).toBe("Maya swapped tiles. Waiting for Sam.");
  });
});

describe("placementDigits", () => {
  it("returns digits in board reading order, not click order", () => {
    expect(
      placementDigits([
        { row: 9, col: 12, digit: 1 },
        { row: 9, col: 8, digit: 4 },
        { row: 9, col: 10, digit: 5 },
      ]),
    ).toEqual([4, 5, 1]);
  });
  it("sorts placements into reading order", () => {
    expect(
      sortPlacements([
        { row: 8, col: 9, digit: 3 },
        { row: 5, col: 9, digit: 1 },
      ]).map((p) => p.digit),
    ).toEqual([1, 3]);
  });
  it("orders vertical plays top to bottom", () => {
    expect(
      placementDigits([
        { row: 8, col: 9, digit: 3 },
        { row: 5, col: 9, digit: 3 },
        { row: 6, col: 9, digit: 5 },
      ]),
    ).toEqual([3, 5, 3]);
  });
});
