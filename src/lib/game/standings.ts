/**
 * Pure helpers that turn a room's move history into the data the scoreboard,
 * move log and board overlays need. Nothing here touches the backend.
 */

export type HistoryMove = {
  guestId: string;
  kind: "play" | "pass" | "swap" | "forfeit";
  placements: { row: number; col: number; digit: number; blank?: boolean }[];
  score: number;
};

export type Tone = "you" | "opp";

/** Left-to-right, then top-to-bottom — the order tiles appear in a sequence. */
export function sortPlacements<T extends { row: number; col: number }>(
  placements: T[],
): T[] {
  return [...placements].sort((a, b) => a.row - b.row || a.col - b.col);
}

/**
 * Digits of newly placed tiles in board reading order. Placements are stored
 * in the order the player clicked them, so sort before showing a sequence.
 */
export function placementDigits(
  placements: { row: number; col: number; digit: number }[],
): number[] {
  return sortPlacements(placements).map((p) => p.digit);
}

/**
 * Which colour a player's tiles use. The viewer is always "you"; anyone else
 * is "opp". A spectator (not in `players`) sees the first seat as "you" so the
 * two players still get different colours.
 */
export function toneFor(
  players: { guestId: string }[],
  viewerId: string,
  guestId: string,
): Tone {
  const viewerSeated = players.some((p) => p.guestId === viewerId);
  if (viewerSeated) return guestId === viewerId ? "you" : "opp";
  return players[0]?.guestId === guestId ? "you" : "opp";
}

/**
 * Map of "row,col" -> guestId of the player who placed the tile. History is
 * capped server-side, so tiles placed before the cap have no entry.
 */
export function deriveTileOwners(history: HistoryMove[]): Map<string, string> {
  const owners = new Map<string, string>();
  for (const move of history) {
    if (move.kind !== "play") continue;
    for (const p of move.placements)
      owners.set(`${p.row},${p.col}`, move.guestId);
  }
  return owners;
}

/**
 * Each player's total right after each history entry, in history order.
 * Works backwards from the players' current scores so it stays correct even
 * when old entries were trimmed from the capped history.
 */
export function runningTotals(
  history: HistoryMove[],
  currentScores: Record<string, number>,
): number[] {
  const remaining = { ...currentScores };
  const totals: number[] = new Array(history.length);
  for (let i = history.length - 1; i >= 0; i--) {
    const move = history[i]!;
    totals[i] = remaining[move.guestId] ?? 0;
    remaining[move.guestId] = (remaining[move.guestId] ?? 0) - move.score;
  }
  return totals;
}


/** "Tied at 24" or "Maya leads by 24". */
export function standingText(
  a: { name: string; score: number; isYou?: boolean },
  b: { name: string; score: number; isYou?: boolean },
): string {
  if (a.score === b.score) return `Tied at ${a.score}`;
  const [lead, trail] = a.score > b.score ? [a, b] : [b, a];
  const who = lead.isYou ? "You lead" : `${lead.name} leads`;
  return `${who} by ${lead.score - trail.score}`;
}

/** What playing the current draft would do to the viewer's position. */
export function draftOutlook(me: number, them: number, draft: number): string {
  const after = me + draft - them;
  const worth = `This draft is worth +${draft}`;
  if (after > 0) return `${worth}, which would put you ${after} ahead.`;
  if (after === 0) return `${worth}, which would tie the game.`;
  return `${worth}, which would leave you ${-after} behind.`;
}

/** Lead describing a move for the status banner. */
export type StatusRoom = {
  status: string;
  turnGuestId: string | null;
  players: { guestId: string; name: string }[];
  lastMove: HistoryMove | null;
};

export function statusText(room: StatusRoom, viewerId: string): string | null {
  if (room.status !== "active") return null;
  const name = (id: string | null) =>
    id === viewerId
      ? "You"
      : (room.players.find((p) => p.guestId === id)?.name ?? "Opponent");
  const yourTurn = room.turnGuestId === viewerId;
  const turn = yourTurn
    ? "Your turn."
    : `Waiting for ${name(room.turnGuestId)}.`;
  const move = room.lastMove;
  if (!move) return turn;
  const who = name(move.guestId);
  let what: string;
  if (move.kind === "play") {
    const seq = placementDigits(move.placements).join("-");
    what = `${who} scored ${move.score}${seq ? ` with ${seq}` : ""}.`;
  } else if (move.kind === "pass") {
    what = `${who} passed.`;
  } else if (move.kind === "swap") {
    what = `${who} swapped tiles.`;
  } else {
    what = `${who} forfeited.`;
  }
  return `${what} ${turn}`;
}
