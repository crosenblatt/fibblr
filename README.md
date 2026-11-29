# Fibblr

Browser game: Scrabble board, digit tiles 0–9, Fibonacci-mod-10 words. Two players with persistent, live rooms.

## Local

1. Install Node 20+ and clone this repo.
2. `npm install`
3. Configure Google OAuth as described below.
4. `npx convex login` then `npx convex dev` (writes `NEXT_PUBLIC_CONVEX_URL` to `.env.local`).
5. In another terminal, `npm run dev` (or `npm run dev:all` to run Convex and Next together).
6. Open two browsers, sign in with different Google accounts, create a room, and share `/room/<guid>`.

`npm test` runs the rules engine.

## Mobile (Expo)

The Expo app in `apps/mobile` uses the same Convex deployment, users, and
persistent rooms as the web app.

```bash
cp apps/mobile/.env.example apps/mobile/.env.local
# Set EXPO_PUBLIC_CONVEX_URL to the target Convex deployment.
npm install
npm run mobile
```

Useful commands:

```bash
npm run mobile:ios
npm run mobile:android
npm run mobile:typecheck
```

Google sign-in returns through `https://fibblr.vercel.app/auth/mobile`, which
bridges the OAuth response into the native `fibblr://auth/mobile` scheme.
Testing that flow requires an Expo development build; Expo Go does not own the
Fibblr scheme.

The native identifiers are:

- iOS: `com.crosenblatt.fibblr`
- Android: `com.crosenblatt.fibblr`

Before store distribution, run `eas build:configure` from `apps/mobile`, add
the resulting EAS project ID, and publish the Apple associated-domain and
Android asset-links files after signing credentials are created.

## Google OAuth

Create a **Web application** OAuth client in the
[Google Auth Platform](https://console.cloud.google.com/auth/clients).

For local development, configure:

- Authorized JavaScript origin: `http://localhost:3000`
- Authorized redirect URI:
  `https://striped-lynx-227.convex.site/oauth/google/callback`

Set the client credentials on the Convex **development** deployment:

```bash
npx convex env set AUTH_GOOGLE_CLIENT_ID <client-id>
npx convex env set AUTH_GOOGLE_CLIENT_SECRET <client-secret>
```

Google credentials belong in Convex environment variables, not `.env.local`
or Vercel. For production, add the production deployment's
`https://<deployment>.convex.site/oauth/google/callback` URI to the same
Google client and set both variables on the Convex production deployment.

## Cloud (Convex + Vercel Hobby)

You need two free accounts: [Convex](https://dashboard.convex.dev) (GitHub login) and [Vercel](https://vercel.com/signup). Do these in order in a normal terminal (login cannot be completed from the agent).

### 1. Convex Cloud

```bash
npx convex login
```

Open the printed URL, sign in with GitHub, paste the token if asked.

Replace the local anonymous deployment with a cloud project:

```bash
npx convex dev --configure=new
```

Pick a team, name the project `fibblr`, and accept a **dev** deployment. Leave it running until it prints `Convex functions ready`.

Then in [dashboard.convex.dev](https://dashboard.convex.dev) → **fibblr**:

1. Deployment switcher: create / select **Production**.
2. Settings → **Generate Production Deploy Key** (enable `deployment:deploy`). Copy it.
3. Copy the production deployment URL (`https://….convex.cloud`).

```bash
npx convex deploy
```

### 2. GitHub

Commit this repo, create a GitHub remote, and push `main`. Vercel auto-deploys from that.

### 3. Vercel

```bash
npx vercel login
npx vercel link
```

In the Vercel project: **Settings → Environment Variables**

| Name | Value | Environments |
| --- | --- | --- |
| `CONVEX_DEPLOY_KEY` | Production deploy key from Convex | Production only |
| `NEXT_PUBLIC_CONVEX_URL` | Production `https://….convex.cloud` URL | Production (optional if the build command injects it) |

Set `AUTH_GOOGLE_CLIENT_ID` and `AUTH_GOOGLE_CLIENT_SECRET` in the
**Convex production deployment**, not in Vercel.

[vercel.json](vercel.json) already sets the build command to:

```text
npx convex deploy --cmd 'next build' --cmd-url-env-var-name NEXT_PUBLIC_CONVEX_URL
```

That deploys Convex functions, then Next, pointing the client at production.

```bash
npx vercel --prod
```

Or connect the GitHub repo at [vercel.com/new](https://vercel.com/new) and push to `main`.

Open the `*.vercel.app` URL in two browsers and create a room.

### Later (optional)

- Preview deploys: Convex project settings → Preview Deploy Key → Vercel `CONVEX_DEPLOY_KEY` for **Preview** only (not the production key).
- Custom domain: Vercel project domains. No Convex custom domain is required for v1.
