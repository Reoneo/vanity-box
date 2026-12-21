# Profile resolution
- Raw IOTA wallet searches select their display domain only from UD NFTs fetched for the linked EVM wallet, then hydrate that domain using the shared resolver; preserve the original search URL and native IOTA asset address to unify both entry points without treating IOTA addresses as EVM addresses.

# Search metadata
- Non-.vanity UD names take their card avatar from `udAvatar` (UD artwork as fallback, like the page); UD serves an SVG wrapper, so `embeddedRaster` extracts the picture.
- The preview card must show what the profile page shows: avatar = linked Vanity (IOTA/IPFS) profile first, then the name's own; header = the name's own first, then the linked profile's (`pageMedia` in `cloudflare-worker/share-preview.js`). The linked profile is found from the name's wallets via the `get-iota-name-by-evm`, `verify-profile-integrity` and `get-iota-onchain-profile` functions; for .vanity the own media come from the UD public profile and metadata records, never UD's generated artwork.
- Owner pictures sit on slow or unreliable hosts: the card worker asks for them like a browser, retries through an image relay, keeps a month-long copy per picture address, and keeps a card with a missing picture only briefly. `ProfileCard` requests the card when a profile opens so it is drawn before the link is pasted.
- `src/lib/seo.ts` builds every page's head (`pageHead`, `profileHead`) and reuses the uploaded sharing-image pointer; favicons stay real files in public so crawlers can fetch them.
- Each route's `head()` emits the single canonical for its own path on the primary domain; identity enrichment must never rewrite the searched page's identity.
- Keep homepage metadata accurate and profile descriptions aligned between `profileHead` and the Cloudflare worker; never add invisible keyword-targeted content as an SEO substitute for visitor-visible content.
- Fetch activity independently in progressive chain batches and merge by chain plus hash; show current-price USD estimates explicitly and leave unknown prices unavailable.
- OpenSea NFT requests return bounded cursor pages; merge by chain, contract, and token ID, preserving continuation without waiting for whole portfolios.

- Shared profile links are the profile's own vanity.box address with a trailing slash (`profileShareUrl`; the router uses `trailingSlash: "preserve"` so they never redirect), and the owner rejected a separate share host. `src/routes/$username.tsx` server-renders the preview tags from the path alone via `profileHead`, so apps that never run scripts still get them. Preview wording is one rule in three places (`profileHead`, `previewText` in `share-preview.js`, `og-injector.js`): the title, then the bio only when the profile has one, otherwise no description tags at all (`__root.tsx` therefore sends no default description). The bio comes from the share worker's `/bio/<name>.json` through `src/lib/profileBio.functions.ts`, looked up only for preview services so people opening a profile never wait for it. The preview picture is a plain JPG on vanity.box (`/api/public/og/<name>.jpg`, `src/routes/api/public/og/$file.ts`), passed on from the `id.vanity.box` worker, which draws the card (header banner, avatar embedded) and turns it into a JPG itself (`cloudflare-worker/share-preview-entry.js`, deployed with `bun run deploy` there); wsrv.nl answers 403 to Cloudflare workers and WhatsApp did not show its picture, so do not point preview tags at it. Bump `CARD_VERSION` in `profileShare.ts`, `share-preview.js` and `og-injector.js` (which must name the same picture, never the square `og-image` function: apps letterbox it with black bars) when the card design changes; default picture and banners are card-sized JPGs in `public/share/`.

- `www.vanity.box` must be able to serve pages itself (no primary-domain redirect) so scheme-less www links preview; the head script in `__root.tsx` moves browsers to vanity.box, and canonical/og:url always name vanity.box.

# DNS maintenance
- Validate completed Dune results before Cloudflare writes; missing executions defer sync without starting billable queries, and shared browser sync deduplicates attempts so maintenance never blocks navigation.

# Bundle weight
- Load heavy rendering libraries (for example the 3D/WebGL stack behind animated backgrounds) through a lazy chunk so first paint and profile resolution never wait on them; the fallback UI must already be on screen.
- Keep the profile-loading scene mounted on resolution failure, switch to the error palette and brake its shared motion delta to zero over 450ms (immediately for reduced motion), including camera easing; this preserves road position without an abrupt stop.
- Lazy-load the React Bits FuzzyText canvas only for failed profile lookups; it overlays the stopped road without delaying successful profile loading.
# Hyperliquid Names
- `.hl` names resolve in the browser through `src/lib/hlNames.ts` (one full-record request keyed by the standard namehash, using HL Names' published public key); keep `.hl` out of the Unstoppable Domains catch-all so missing names fail fast.

# Desktop profile navigation
- Keep desktop section navigation outside the scrolling right-panel content; mobile retains its separate action layout so sections stay reachable without altering phone profiles.
- Use the shared PillNav with design-system buttons for desktop section switching, preserving panel actions without navigating away from the profile.

# Dock and wallet linking
- The dock's Back item follows `src/lib/profileTrail.ts`, fed with the router's history index: the browser's own entry is written late.
- The dock and the open ProfileCard talk through window events (`vanity-profile-scrolled` shows the dock's Back to top item, `vanity-scroll-top` performs it), so the dock never needs the profile's scroll container.
- Profile avatars render through `useFirstLoadableImage` (linked profile's picture, then the name's own), because a stored picture address can stop answering; never pass a single unverified avatar URL to the avatar or page icon.
- Snapshot governance data is read in the browser from Snapshot's public hub (`src/lib/snapshot.ts`): it needs no key and its limit is per visitor.
- The dock's Share item dispatches `vanity-share-profile` and the open ProfileCard performs the share, so share logic stays in one place.
- Wagmi/RainbowKit hooks for the Passkey window live in `EthWalletPasskeyLink.tsx`, mounted only when the wallet config is ready; the Passkey dialog closes while the RainbowKit chooser is open because it would otherwise cover it.

# App structure (TanStack Start)
- Routes in `src/routes/` are thin: they own `head()` and render a page from `src/app/clientPages.tsx`, which lazy-loads pages in the browser only (empty stand-in when `import.meta.env.SSR`), because the wallet kits cannot run on the server.
- `clientPages.tsx` loads `src/app/bufferPolyfill.ts` before any page; do not reintroduce a build-time Node polyfill plugin, the dev bundler cannot resolve it.
- Component CSS files sit inside `@layer components`, and `.container` spacing lives in that layer too, so Tailwind utilities on the same element keep winning as they did on v3.
- New backend logic that needs no service-role key goes in `src/lib/*.functions.ts` server functions; `.lovable/migrate-to-tanstack/edge-function-classification.json` records which old edge functions moved and which remain.
- `SearchInterface` reads the profile name from the path, not the route params: the path updates before the params when leaving a profile, and a stale name would reload that profile.
- `useProfileFavicon` swaps the root icon links to the open profile's avatar in the browser and restores them on leaving; keep the icon links in `__root.tsx` as the site default, since share sheets read the live page icon.
- Farcaster reads use server functions with `NEYNAR_API_KEY`; missing accounts return empty feeds, not input errors.
- ProfileFeed reads Bluesky in-browser; mergeFeeds gates unfinished pages to preserve date order.

- PostImages uses HTTPS and thumbnail fallbacks; post previews use network metadata, never arbitrary page fetches.
- Header menu: `SiteMenu.tsx` (React Bits `FlowingMenu.jsx`), non-modal so the menu button closes it; theme-token colours.

# Bluesky handle approvals
- A name's Bluesky link is accepted by the share worker (`bluesky-handle.js`) from the holder's signature or from the passkey of the IOTA wallet linked to the holder; the worker recovers the passkey's key from the approval itself, because the existing passkey sign-in function does not check signatures and must not be trusted for this. `issue-ethereum-vc` only records a wallet link whose signed text names the IOTA wallet.

