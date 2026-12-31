import type { Turn, Verdict } from "./bot";
import { placementDigits } from "./standings";

export const HEADLINES: Record<Verdict, string> = {
  best: "Best move",
  great: "Great move",
  good: "Decent, but there was better",
  missed: "Missed opportunity",
  none: "No play was possible",
};

export function whatYouDid(turn: Turn): string {
  if (turn.kind === "pass") return "You passed.";
  if (turn.kind === "swap") return "You swapped tiles.";
  return `You played ${placementDigits(turn.placements).join("-")} for ${turn.score}.`;
}
