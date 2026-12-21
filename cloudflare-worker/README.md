# Vanity.box OG Meta Injector (Cloudflare Worker)

This Worker fixes social-preview crawlers (X/Twitter, iMessage, Facebook,
LinkedIn, Slack, Discord, WhatsApp, Telegram, etc.) so that sharing
`https://vanity.box/smith.box` previews with the profile's actual avatar —
no `?avatar=` query string required.

## Why this exists

`vanity.box` is a Vite + React SPA. The per-profile `<meta property="og:*">`
tags are injected client-side by `react-helmet-async`. Social crawlers do
**not** execute JavaScript, so they only see the static tags in
`index.html`, which point at the generic brand image.

This Worker sits at the edge (Cloudflare, in front of the Lovable origin),
inspects the User-Agent, and — for crawlers only — rewrites `index.html`
on the fly to inject the right meta tags. Real users get the original
SPA passthrough with zero added latency.

## Deploying

### One-time setup

```bash
npm i -g wrangler        # Cloudflare CLI
wrangler login           # auth in your browser
```

### Deploy

From the `cloudflare-worker/` directory:

```bash
wrangler deploy
```

`wrangler.toml` already declares routes for `vanity.box/*` and
`www.vanity.box/*` so the Worker takes effect immediately after deploy.

### Verify

```bash
# As a real user — should return the SPA index.html unchanged
curl -sI https://vanity.box/smith.box

# As Twitterbot — should return HTML with og:image pointing at vanity.box/api/public/og/<name>.jpg
curl -s -H "User-Agent: Twitterbot/1.0" https://vanity.box/smith.box | grep og:image
```

Then paste a profile URL into:
- https://cards-dev.twitter.com/validator
- https://www.opengraph.xyz/url/https%3A%2F%2Fvanity.box%2Fsmith.box
- https://developers.facebook.com/tools/debug/

## Updating the crawler list

Edit `CRAWLER_REGEX` in `og-injector.js` and redeploy.

## Updating reserved paths

Edit `RESERVED_PATHS` in `og-injector.js` to exclude any new top-level
non-profile routes (e.g. `/messages`, `/privacy`).

## Wildcard subdomains (Bluesky handles)

`*.vanity.box` is now bound to the Worker as well so any `.vanity` owner
can use `<name>.vanity.box` as a Bluesky handle.

For this to work you need:

1. A **wildcard DNS record** in Cloudflare DNS for the zone:
   - Type: `CNAME`
   - Name: `*`
   - Target: `vanity.box`
   - Proxy status: **Proxied (orange cloud)** — required so the Worker can
     intercept the request and so Cloudflare terminates TLS for every
     subdomain (no per-name certificate needed).
2. Universal SSL with the **"Always Use HTTPS"** + wildcard certificate
   enabled (default on Cloudflare).
3. Redeploy the Worker (`wrangler deploy`) after editing `wrangler.toml` so
   the new `*.vanity.box/*` route is picked up.

The Worker then:
- Serves `https://<sub>.vanity.box/.well-known/atproto-did` as plain text
  by calling the public `get-bluesky-did` Supabase function.
- Returns the apex SPA shell for any other path on `<sub>.vanity.box`. The
  SPA's `main.tsx` then redirects to `vanity.box/<sub>.vanity` so the
  matching profile loads.


## Pending .vanity Bluesky handles (not activated)

`bluesky-handle.js` adds signed name links with `HandleStore`. The app calls
`id.vanity.box/bluesky/*` and verifies the public
`<name>.vanity.box/.well-known/atproto-did` before suggesting a Bluesky change.
It reports unavailable until the storage binding is present.

Activation is **on hold for the owner's Cloudflare connection and approval**.
Do not run the existing generic deploy as activation: it does not supply the
`HANDLES` Durable Object binding or the SQLite class migration. Deployment must
preserve the image renderer's WASM modules, existing account settings and bindings.
Use a SQLite-backed `HandleStore`, not a legacy KV-backed namespace, so the
Workers Free plan is supported. Do not upgrade the account plan automatically.

The current `*.vanity.box/*` redirect worker must dispatch the exact
`/.well-known/atproto-did` path to the handle service before applying its existing
profile redirects. Read its current source and settings before deployment;
retain all other redirects and the more-specific apex, www and id routes.
Never replace the broad wildcard with the image renderer's route.

After activation, check a holder-signed real name through the public HTTPS path,
check unlinked names return 404 without a redirect, check ordinary name URLs
still reach their profiles, and complete Bluesky's bidirectional handle check.
The app alone cannot change an account's handle: its owner finishes in Bluesky.
