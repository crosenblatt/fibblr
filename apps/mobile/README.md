# Fibblr for iPhone

The Expo app runs practice games locally. You go first. Leaving the match or
reloading the app discards it. No Convex deployment or sign-in is needed.

From the repository root, install the root dependencies with `npm ci` if
needed for tests. Use an Apple Silicon build of Node on an Apple Silicon Mac.
With Xcode and an iOS simulator runtime installed, run

```sh
cd apps/mobile
npm ci
npm run ios
```

For a physical iPhone, install Expo Go, connect to the same Wi-Fi network as
the Mac, run `npm start` in this directory and scan the QR code with Camera.
Keep Metro running while using the development app.

Select a tile and tap a square, or drag from the rack. A question mark is a
blank. Sort orders the remaining tiles from lowest to highest with blanks last.
Drag a gold tile or tap it and then an empty square to move it. Double-tap a
gold tile to return it to the rack or use Recall to clear the whole draft.
Pinch or use Zoom, then pan to position the board. Fit board restores the full view.

Metro watches the shared TypeScript engine in `../../src/lib/game`.
The phone uses its own dependencies and lockfile. Run `npm run typecheck`
here and `npm test` from the repository root. The root Vitest suite covers
board coordinates as well as the engine and bot.

Coach feedback is on by default. Change it before starting practice. After a
play, pass or swap, tap Coach at the top of the board to review the latest
turn. If more points were available, gold tiles show the suggested play on
the original board. The coach evaluates immediate points only.

For signed iPhone betas, see the [TestFlight checklist and tester notes](TESTFLIGHT.md).
