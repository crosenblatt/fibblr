import { analyzeTurn, type RecapTurn } from "./game/recap";

// Searching every turn takes long enough to stutter the page, so it runs here.
self.onmessage = (event: MessageEvent<RecapTurn[]>) => {
  const turns = event.data;
  self.postMessage(turns.map((_, i) => analyzeTurn(turns, i)));
};
