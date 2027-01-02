# Linked-wallet profiles
- [x] Unify raw IOTA and linked-domain identity and asset resolution.
- [x] Verify Mrs.Vanity and its linked IOTA wallet in the running app: matching 3 NFTs, Ethereum/IOTA wallets, avatar, bio and activity.

# SEO and claim information
- [x] Improve accurate metadata and search discovery for Vanity, blockchain, ID, decentralised wallet and Web3 without redesigning the site.
- [x] Remove Vanity.ton claiming information from search results and ID bundles while retaining TON wallet support.
- [x] Verify metadata, sitemap and the unchanged homepage in the preview.
- [ ] Make search changes live: requires frontend publishing and deployment of the updated Cloudflare worker; deployment access is not configured in this task.

# Sharing and search appearance
- [x] Set supplied landscape sharing image and exact preview title.
- [x] Set supplied square image as the search favicon and verify delivered metadata.
- [x] Share only the clean profile URL, without bio text or a separate image attachment.
- [x] Verify the profile URL retains avatar-preview metadata.
# November activity and collection improvements
- [x] Review branded AI Overview eligibility: Google controls query-specific inclusion; no Search Console connection is available.
- [x] Display current-price USD estimates or explicit unavailable values for all activity; verified Ethereum estimates on desktop.
- [x] Load activity independently and progressively across chains; verified real-wallet responses without runtime errors.
- [x] Display NFT pages progressively, preserving complete collections and deduplication; verified 533 first-page items in 3.3 seconds and 474 next-page items with no overlap.
- [x] Deploy and verify real-wallet activity and large NFT collections.
- [ ] Numeric USD values for every token: blocked where market providers have no price; show unavailable instead.
- [ ] Make frontend activity/NFT layout live: requires publishing.

# Desktop profile refinement
- [x] Apply gold PillNav with black pills, white labels, fill hover and active dots to desktop only.
- [x] Verify desktop pill navigation and unchanged mobile controls.
- [x] Move section buttons from profile details into the right panel header on desktop only.
- [x] Compact desktop avatar, social items, token rows and spacing.
- [x] Verify all six desktop sections switch, real profile social links render, and mobile actions remain unchanged.

# Profile link previews
- [x] Fix Spydansr.Base.Eth's black shared avatar; deployed the image worker, checked the rendered JPEG and preview app's public image route; 24 sharing tests pass.
- [ ] Publish card version 12 so vanity.box requests the corrected image instead of the cached black-avatar picture; waits on the owner.
- [x] Share the profile's own vanity.box address (no id.vanity.box link) with an avatar-only preview and no bio.
- [x] Publish so vanity.box serves the profile preview details.
- [x] Preview picture shows the linked profile's avatar and header (Mrs.Vanity), for names, wallets and .iota alike.
- [ ] Publish so shared links name the refreshed picture (version 9) and prepare it when a profile opens; waits on the owner.
- [ ] Avatar previews in apps that never run the page (WhatsApp, iMessage, Signal): needs the owner to reconnect vanity.box in Project Settings → Domains with "Uses Cloudflare or similar proxy", then switch the Cloudflare records to proxied so the preview worker runs on vanity.box itself.

# App upgrade for profile previews
- [x] Upgrade the app so each profile page sends its own name and avatar preview to every app, WhatsApp included.
- [x] Verify pages, profile, section buttons and not-found screen on desktop and phone sizes.
- [ ] Make the upgrade live: requires publishing, then a WhatsApp test with a profile not shared before.
- [ ] Move the remaining behind-the-scenes services over (30 can move; the rest need a key that is not stored).

# Home button, Reputation label and WhatsApp picture
- [x] Home button on a profile returns to the home page (checked at phone size).
- [x] Phone profiles show "Reputation" instead of "Rep"; desktop unchanged.
- [x] Preview picture is a plain JPG on vanity.box, like the homepage picture.
- [ ] Publish, then test WhatsApp with a profile not shared there before.

# Share sheet thumbnail and Telegram picture
- [x] Page icon on a profile is the profile's avatar, so the phone share sheet shows it instead of the logo (icon swap checked at phone size; the share sheet itself needs the owner's phone).
- [x] Confirmed the live preview picture is the header banner behind the avatar with no black bars; Telegram's black-bar picture is one it saved from an earlier version.

# .vanity preview media
- [x] Use owner-set IPFS header and avatar images in .vanity previews.
- [x] Verify missing-image profiles show only the default header and deploy the preview change (Mrs.Vanity: 1200×630 JPG, no avatar).
- [ ] Publish the updated picture version in profile-page metadata so saved previews can request the new image.

# www links without https://
- [x] Visitors who open a www.vanity.box page are moved to vanity.box by the page itself (checked in a browser), so www can serve pages directly.
- [ ] Previews for links typed as www.vanity.box/… in every app: needs the owner to choose "Unset as primary" on vanity.box in Project Settings → Domains, so www answers with the page instead of forwarding; then publish and re-test.

# Avatar fallback, Snapshot, phone Farcaster feed
- [x] Profile avatar falls back to the name's own picture when the linked profile's picture no longer loads (softmod.eth checked at phone size).
- [x] Snapshot votes, proposals and spaces in Reputation on phone and desktop (checked with brantly.eth's wallet).
- [x] Phone profiles show the Farcaster feed under the profile details, loading more on scroll (vitalik.eth: 25 → 50 posts).
- [x] Dock shows Back to top once the section buttons scroll away, and returns to the top (checked at phone size).
- [ ] Publish to make these live on vanity.box; waits on the owner.
- [x] Link-preview picture uses the name's own avatar when the linked profile's picture no longer loads (softmod.eth picture checked live); the avatar viewer leaves the dead picture out.

# Avatar window, Farcaster comments, preview wording (10 Dec 2026)
- [x] Cleaner picture-first avatar/header window.
- [x] Comments pop-up on Farcaster posts with commenters opening their profiles.
- [x] Preview text "Web3 Profile: <name>" plus bio, title only without a bio (share worker deployed).
- [ ] Publish so vanity.box sends the new preview wording (waits on the owner pressing Publish).

# Back arrow, comments window, Unstoppable preview avatars (10 Dec 2026)
- [x] Dock back arrow only when a profile was opened from another profile (commenter or search).
- [x] Cleaner Farcaster comments window.
- [x] Unstoppable names show their avatar in link previews (worker deployed, card version 10).
- [ ] Publish so shared links point at card version 10 (owner).

# Bluesky feed (10 Dec 2026)
- [x] Bluesky domain/linked-handle lookup and uploaded butterfly icon.
- [x] Feed dropdown with All, Farcaster and Bluesky; chronological merged pagination.
- [x] Verified the menu, real Bluesky pagination (25 to 50), and both networks in All on a phone-sized preview; Bluesky account lookup mapped to Jay for this UI test.

# Post link preview images (11 Dec 2026)
- [x] Show network-provided link preview images, titles and descriptions in Farcaster and Bluesky posts.
- [x] Parsing tests pass; real Farcaster image verified on Vitalik.Eth and real Jay Bluesky image verified via account mapping in the phone preview.

# Feed images and glass header (12 Dec 2026)
- [x] Display every attached Farcaster and Bluesky image, including pending Farcaster image metadata, with HTTPS and Bluesky thumbnail fallbacks.
- [x] Replace the gold header gradient with a translucent gold glass effect; footer unchanged.
- [x] Verify two real Farcaster attachments on Vitalik.Eth, the real Bluesky POAP preview on Vanity.Box, and glass headers on phone and desktop; 16 tests pass.
- [ ] External Firefly link-preview pictures that return 429: require the image host to accept requests; direct post attachments work.

# Farcaster wallet lookup error (12 Dec 2026)
- [x] Move both feed callers to the shared server lookup; wallets without Farcaster accounts return an empty feed instead of a missing-identifier error.
- [x] Verify Vitality.Eth loads without the rejected request or blank screen, Vitalik.Eth still shows Farcaster posts, and all 22 feed regression tests pass.

# Image posts and clear header (12 Dec 2026)
- [x] Remove coloured header tints while retaining transparent glass and the unchanged footer.
- [x] Phone photos posted as .heic attachments (Spydansr.Base.Eth) now count as images; verified loading in the phone preview.
- [x] Profile banner runs under the glass bar, no line under it, gold side borders on top; checked on phone and desktop.

# Flowing menu (15 Dec 2026)
- [x] Menu button opens the flowing menu (How this works, Integrations, Contact) with the V logo in the moving band; follows light and dark mode.
- [x] Compact menu rows, reduce band images by 30%, remove the menu theme switch and verify the footer stays visible on phone and desktop in both themes.
- [x] "How this works" and "Integrations" removed for now; Contact is a plain email link with no address shown.

# Vanity Bluesky handles
- [x] Expose DNS with a Bluesky tab in both pencil edit paths; verified the My IDs pencil path on phone and desktop.
- [x] Add collection selection, account resolution, signing and link removal; verified real Mrs.vanity/Maleek.vanity selection. Saving remains gated on live service availability.
- [x] Name verification service and storage are live (21 Dec 2026): unlinked name addresses answer 404 without forwarding, ordinary name addresses still open their profiles, a wallet that does not hold the name is refused, and the phone Bluesky tab offers signing. No paid plan needed.
- [ ] Mrs.vanity's holder wallet signs the link in DNS → Bluesky, then Bluesky → Change Handle → "No DNS Panel" → Verify Text File; only the owner can do both. The "DNS Panel" option in Bluesky cannot work for these names.
- [x] Spydansr.Base.Eth's preview picture now shows the avatar instead of a black square on the picture service (card version 13).
- [ ] Publish so shared links ask for card version 13; waits on the owner.
- [x] Six app tests and eight name-service tests pass, including signed holder-only writes, expired/replayed signatures, transfers and removal. Phone/desktop picker verified. Real Bluesky verification and the IOTA edit path await further end-to-end checking after activation.

- [x] Explained API token versus IDs, required permissions, Free allowances and Paid $5/month minimum; account plan/usage not verified.

# Passkey DNS wallet detection
- [x] Automatically resolve the connected passkey wallet’s linked Ethereum collection without a connection popup.
- [x] Preserve explicit holder signatures and the primary IOTA session; 15 tests cover linked, unlinked, mismatched wallets and explicit signing.
- [x] Verify DNS browsing in the running phone preview with Mrs.vanity’s real linked collection; passkey session preserved and no WalletConnect popup.

# Ethereum linking and Identity (21 Dec 2026)
- [x] Let WalletConnect receive taps from Ethereum linking and recover after dismissal.
- [x] Use the Tokens Ethereum icon across wallet linking and remove Request Credential from Identity.
- [x] Check phone/desktop QR screens, cancellation recovery, preserved IOTA session, and wallet-flow regression tests.

# Edit window visual refinement (22 Dec 2026)
- [x] Refine Profile fields, header, tabs and fixed Save/Cancel area without changing saving.
- [x] Refine Identity rows and contain long credential addresses.
- [x] Refine DNS/Bluesky cards and Verify control; four existing verification tests pass.
- [x] Check all three tabs at 411×801; a linked credential and populated DNS collection were not available in this preview session.

# Desktop profile workspace (22 Dec 2026)
- [x] Refine desktop identity card, content panels, section headings and gold navigation without changing phone profiles.
- [x] Check all six desktop sections in both themes and preserve the phone layout.
- [x] Keep the existing header, footer and gold outer border unchanged.

# Desktop scrolling and feed
- [x] Remove the extra right-panel heading and domain chip; place the existing feed below the left identity card.
- [x] Replace nested desktop scrolling with one page scroll; preserve phone layout and page frame.
- [x] Verify desktop scrolling, all six sections, feed filtering, both themes and unchanged phone layout; all 69 tests pass.

# Full-page editor and name redirects
- [x] Expand Edit Profile within the header/footer/gold frame with one scroll and remove Unstoppable claiming.
- [x] Add collapsible Handle and URL redirect options with owner-approved saves and default restoration.
- [x] Test editor on phone/desktop and redirect security, defaults and Bluesky coexistence.
- [x] Activate updated Cloudflare name forwarding with Reon's approval; live default profile destinations, Mrs.vanity's Bluesky verification and unsigned-write rejection checked.
- [ ] Complete a real owner-approved custom destination save; requires the owner's wallet approval in DNS → URL redirect.

# Primary name, profile colour, DNS tabs (23 Dec 2026)
- [x] Menu shows only Contact as an email link; DNS tabs use +/− with one open at a time (checked at phone size).
- [x] Profile colour palette in Edit Profile recolours header, footer and border; a visitor sees a saved colour in light and dark mode (checked with a stand-in saved profile).
- [x] Primary .vanity name picker; wallet searches show it while the wallet holds it (rule tested).
- [ ] Save a real colour and primary name from the owner's wallet, then publish; only the owner can do both.
- [x] Colour is read from a fast lookup and applied before the profile appears; searched names show their owner's colour (checked with Mr.Vanity, Vanity.Box, Vanity.Iota and the wallet; other owners stay gold).

# Dock profile name and fresh domain lists
- [x] Correct raw wallet headings and show the owned name before its artwork finishes loading; checked the real linked wallet from the phone dock.
- [x] Refresh owned names in Bluesky, URL redirect and the primary-name picker; discard removed selections.
- [x] All 87 regression tests pass; real Mr.Vanity selection checked in both phone DNS tabs without writing changes.

# Faster linked profile reveal
- [x] Let known names appear with their saved colour without waiting for extra linked details.
- [x] Merge duplicate running IOTA document requests without caching finished profiles.
- [x] Mr.Vanity appears in 4–5 seconds with its saved colour even with the document stalled; raw wallet links still first reveal Mr.Vanity. All 90 regression tests pass.

# Faster dock profile entry and wallet editing
- [x] Store the connected passkey wallet's primary .vanity name and open it directly from every Profile dock button; use wallet address when absent.
- [x] Connecting a wallet must not open a profile automatically.
- [x] Show Edit on the first Profile click and keep the user's own wallet profile selected.
- [x] Apply saved profile changes and close the editor after success; retain it after a failed save.
- [x] Check wallet/profile entry and editor saving in the phone browser (saving intercepted, no real changes); 97 regression tests pass.

# Dock search and searched IDs
- [x] Reuse Home’s appearance for dock search, keeping the header, footer and dock visible.
- [x] Add Recent Searches display for eight site-wide popular IDs, with clickable IDs and non-blocking loading.
- [x] Activate shared search counts in Supabase; connection responding, public reads and validated counter live, no visitor identities stored.
- [x] Verify Home-like dock search, both themes and clickable IDs on phone and desktop with simulated counts; real unavailable-service state checked. All 100 tests pass.
- [x] Verify real searches from separate phone/desktop visitors update the same totals and show IDs ranked by popularity; all 100 regression tests pass.

# Search cover and dock connect button (31 Dec 2026)
- [x] Search screen covers the whole profile, running under the header and behind the dock.
- [x] Dock hides the connect button once a wallet is connected.

# Search counts (1 Jan 2027)
- [x] Keep Recent Searches limited to search submissions, not profile visits or shared links.
- [x] Exclude preview/development searches; browser checks cover typed searches and recent-ID clicks on phone/desktop, tests verify published hosts still record.

# Last-24-hour Recent Searches
- [x] Show only published Search submissions from the last 24 hours, newest first; exclude direct/shared profile visits.
- [x] Verify the real dock list on phone and desktop and run all 114 regression tests.
- [ ] Publish the updated list on vanity.box; waits on the owner.

# X feed and white profile buttons
- [ ] Add X posts from the profile social handle: waits on an X connection, declined by the owner.
- [x] Keep profile dock and action/section button text white for all selected colours and both themes.
- [x] Verify white dock icons and section labels on phone/desktop, light/dark themes, gold/light-green/dark-red accents.
