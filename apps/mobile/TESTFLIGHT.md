# Fibblr 0.1.0 for TestFlight

The first iPhone beta is offline practice. The [Expo project](https://expo.dev/accounts/crosenblatt/projects/fibblr) is linked to the personal account `crosenblatt`. The production profile builds a store-signed release and auto-increments the remote iOS build number. Keep the version in `app.json` and `package.json` aligned when changing the public version.

## First release

1. Once Apple Developer enrollment is active, select the correct Apple team and register the explicit identifier `com.crosenblatt.fibblr` under [Identifiers](https://developer.apple.com/account/resources/identifiers/list). Verify availability before signing. If the ID changes, update `ios.bundleIdentifier` in `app.json` first.
2. Create an iOS app in [App Store Connect](https://appstoreconnect.apple.com/apps) with the same identifier. Suggested name **Fibblr**, primary language **English (U.S.)**, SKU **fibblr-ios**. Confirm name availability. The numeric Apple ID in App Information is the value for `submit.production.ios.ascAppId` in `eas.json` if automating submissions.
3. Use the commands below from the repository root with Node 24.3+ on the Node 24 line or Node 26. Run the build and submission interactively. Verify the Expo account and Apple team when prompted. Keep signing credentials and API keys outside Git.

```sh
cd apps/mobile
npm ci
npx eas-cli@28.5.0 whoami
npx eas-cli@28.5.0 build --platform ios --profile production
```

After the build succeeds, select that exact build for upload.

```sh
npx eas-cli@28.5.0 submit --platform ios --profile production
```

4. Wait for processing. Answer Apple's export compliance questions for the actual binary. Add a monitored feedback email and review contact details directly in App Store Connect. Use the copy below for the TestFlight fields.
5. Create an internal group first and test on a physical iPhone. Check the icon, cold launch, offline play, layout, and coach review. Check a small screen if available. Report the build number with any issues.
6. Create an external group, attach the verified build and submit it for TestFlight review. Once approved, invite the intended testers by email. This is separate from releasing publicly on the App Store.

## Privacy before external review

1. After the web deployment, open https://fibblr.vercel.app/privacy in a private browser window. Check that the iPhone policy appears without signing in.
2. In App Store Connect, open Fibblr → App Privacy. Set the Privacy Policy URL to https://fibblr.vercel.app/privacy and save. Review the data collection answers against the actual release and [Apple’s disclosure guidance](https://developer.apple.com/app-store/app-privacy-details/). Practice and Coach run on device. [TestFlight](https://www.apple.com/legal/privacy/data/en/test-flight/) separately provides tester details, diagnostics and feedback.
3. Install the new build internally. Open Privacy Policy from the start screen and from the bottom of Rules during a match. Return to the game and check that the board is unchanged.
4. Keep TestFlight feedback monitored for privacy requests. Replace that contact method before distribution outside TestFlight. Revisit the policy and disclosures before adding accounts, online play or analytics.

## Beta app description

Fibblr is a number game for iPhone. Build Fibonacci sequences across a 15×15 board, use bonus squares and try to beat a computer opponent. Choose from three difficulty levels and turn on Coach to see where you could have scored more. Practice works offline without an account. Leaving a match or restarting the app clears that game.

## What to test

Play a game with Coach on, then try a different difficulty. Check whether dragging and tapping place tiles where you expect, especially while zoomed in. Try moving a gold tile and double-tapping it to recall it. Tap either scorecard to check the scoring math. After a turn, open Coach and compare its suggestion with your play.

If something looks wrong, send feedback through TestFlight with your iPhone model, iOS version, build number, and the steps that led to the problem. A screenshot of the board and rack helps with scoring issues.

## Beta review notes

No login, purchase or external service is required. Choose a difficulty and tap Start practice. Place one tile on the center star and tap Play. After the bot replies, tap Coach in the header or a scorecard to inspect the turn. Rules opens the game instructions. This build includes single-player practice only.

## Build maintenance

Run EAS commands in `apps/mobile`. The repository's `.easignore` includes the mobile source, assets and shared engine. If adding another shared directory, update that file and check the archive before building.

```sh
npx eas-cli@28.5.0 build:inspect -p ios -e production -s archive -o "$(mktemp -d)/archive"
```

See [Expo iOS submission](https://docs.expo.dev/submit/ios/), [Expo version management](https://docs.expo.dev/build-reference/app-versions/) and [Apple's external testing guide](https://developer.apple.com/help/app-store-connect/test-a-beta-version/invite-external-testers/).
