# Profile resolution
- Raw IOTA wallet searches select their display domain only from UD NFTs fetched for the linked EVM wallet, then hydrate that domain using the shared resolver; preserve the original search URL and native IOTA asset address to unify both entry points without treating IOTA addresses as EVM addresses.

# Search metadata
- Keep the homepage sharing image in sync between static HTML and client metadata using the uploaded asset pointer; favicons stay real files in public so crawlers can fetch them.
- AppRoutes owns the single client-rendered canonical tag using the primary domain and actual pathname; profile metadata must not add a second canonical, so identity enrichment cannot rewrite the searched page's identity.
- Keep static homepage metadata accurate and align profile descriptions in DynamicMetaTags and the Cloudflare worker; never add invisible keyword-targeted content as an SEO substitute for visitor-visible content.
- Fetch activity independently in progressive chain batches and merge by chain plus hash; show current-price USD estimates explicitly and leave unknown prices unavailable.
- OpenSea NFT requests return bounded cursor pages; merge by chain, contract, and token ID, preserving continuation without waiting for whole portfolios.

- Shared profile links are the profile's own vanity.box address with a trailing slash (`profileShareUrl`); the host answers preview services with 404 for dotted paths without it, and the owner rejected a separate share host. An inline script in `index.html` rewrites the preview tags from the path before the app loads (kept in sync with `DynamicMetaTags`), and previews never include the bio. `id.vanity.box` (`cloudflare-worker/share-preview.js`) only draws the avatar card (`/card/<name>.svg`, avatar embedded) that pages reference as a wsrv.nl JPG, because the edge function cannot be redeployed and previews need a raster image without redirects.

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
- The dock's Share item dispatches `vanity-share-profile` and the open ProfileCard performs the share, so share logic stays in one place.
- Wagmi/RainbowKit hooks for the Passkey window live in `EthWalletPasskeyLink.tsx`, mounted only when the wallet config is ready; the Passkey dialog closes while the RainbowKit chooser is open because it would otherwise cover it.
