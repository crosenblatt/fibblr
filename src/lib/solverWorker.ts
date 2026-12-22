import { rankedPlays } from "./game/solver";

// Searching takes long enough to stutter the page, so it runs here.
self.onmessage = (
  event: MessageEvent<{ board: (number | null)[]; rack: number[]; blanks: boolean[] }>,
) => {
  const { board, rack, blanks } = event.data;
  self.postMessage(rankedPlays(board, rack, blanks));
};
