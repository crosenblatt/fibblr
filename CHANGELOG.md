# Changelog

## Unreleased

### Added

- Practice mode at `/practice`: play a bot (Easy, Medium, Hard) with optional
  feedback on each of your moves. The game runs in the browser and writes
  nothing to the database.
- Post-game recap for both players: score chart, highlights (best play, average,
  efficiency, 7-tile bonuses, passes, swaps), tiles received, and each player's
  three biggest missed opportunities with the board.
- "View recap" on the game-over banner and in match history.

### Data and storage

- New `gameTurns` table (one row per turn, including the rack held) and
  `gameRecaps` table (one row per finished game). Roughly 20 KB or less per game.
- Recaps and their turn rows are deleted 30 days after the game ends. Match
  history and win/loss records are unaffected.
- Schema changes are additive; no migration. Games already in progress at
  deploy time, and earlier games, have no recap.
