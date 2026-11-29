import type { NextRequest } from "next/server";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function GET(request: NextRequest) {
  const callbackParams = new URLSearchParams();
  for (const name of ["convexAuthCode", "convexAuthError"]) {
    const value = request.nextUrl.searchParams.get(name);
    if (value) callbackParams.set(name, value);
  }

  const query = callbackParams.toString();
  const deepLink = `fibblr://auth/mobile${query ? `?${query}` : ""}`;
  const scriptValue = JSON.stringify(deepLink).replaceAll("<", "\\u003c");

  return new Response(
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Open Fibblr</title>
    <style>
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #1b2420; color: #f4efe4; font: 16px system-ui, sans-serif; }
      main { max-width: 28rem; padding: 2rem; text-align: center; }
      a { display: inline-block; margin-top: 1rem; border-radius: .5rem; background: #c8b48a; color: #1b2420; padding: .75rem 1rem; font-weight: 600; text-decoration: none; }
    </style>
  </head>
  <body>
    <main>
      <h1>Opening Fibblr…</h1>
      <p>If the app does not open automatically, use the button below.</p>
      <a href="${escapeHtml(deepLink)}">Open Fibblr</a>
    </main>
    <script>window.location.replace(${scriptValue});</script>
  </body>
</html>`,
    {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
