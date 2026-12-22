import { describe, expect, it } from "vitest";
import { botTurn, chooseBotPlay, judge, turnOf, type Difficulty } from "./bot";
import { startGame } from "./move";
import { rankedPlays, type BestPlay } from "./solver";
import type { GameState } from "./types";

const ranked: BestPlay[] = [100, 90, 70, 40, 30, 5].map((score) => ({
  score,
  placements: [],
}));

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

describe("bot", () => {
  it("scores more the harder it is", () => {
    for (const roll of [0, 0.5, 0.999]) {
      const score = (d: Difficulty) => chooseBotPlay(ranked, d, () => roll)!.score;
      expect(score("hard")).toBe(100);
      expect(score("medium")).toBeLessThan(score("hard"));
      expect(score("easy")).toBeLessThan(score("medium"));
    }
    expect(chooseBotPlay([], "hard")).toBeNull();
  });

  it("swaps when nothing fits, and passes when it cannot swap", () => {
    const state = startGame(
      [
        { guestId: "bot", name: "Bot", score: 0, rack: [] },
        { guestId: "you", name: "You", score: 0, rack: [] },
      ],
      seeded(1),
    );
    const swapped = botTurn(state, "bot", [], "hard", seeded(2));
    expect(swapped.ok && swapped.state.lastMove?.kind).toBe("swap");
    const passed = botTurn({ ...state, bag: [] }, "bot", [], "hard", seeded(2));
    expect(passed.ok && passed.state.lastMove?.kind).toBe("pass");
  });

  it("finishes games at every difficulty with legal moves", () => {
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      const rng = seeded(7);
      let state: GameState = startGame(
        [
          { guestId: "a", name: "A", score: 0, rack: [] },
          { guestId: "b", name: "B", score: 0, rack: [] },
        ],
        rng,
      );
      for (let turn = 0; turn < 200 && state.status === "active"; turn++) {
        const id = state.turnGuestId!;
        const { board, blanks, rack } = turnOf(state, id, "play");
        const result = botTurn(state, id, rankedPlays(board, rack, blanks), difficulty, rng);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
      }
      expect(state.status).toBe("finished");
    }
  });

  it("judges a turn against the best one", () => {
    const best = ranked[0]!;
    expect(judge(100, best)).toBe("best");
    expect(judge(80, best)).toBe("great");
    expect(judge(50, best)).toBe("good");
    expect(judge(0, best)).toBe("missed");
    expect(judge(0, null)).toBe("none");
  });
});
