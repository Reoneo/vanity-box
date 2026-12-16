/**
 * Public profile link used when sharing: the profile's own vanity.box address.
 *
 * The server sends each profile page with its own preview tags (src/lib/seo.ts),
 * so every preview service sees the profile's avatar card there.
 */
export const PROFILE_SHARE_ORIGIN = "https://vanity.box";

export const HOME_SHARE_IMAGE =
  "https://vanity.box/__l5e/assets-v1/01db8d78-2e8c-469d-8ef1-29b8840e7e8f/vanity-sharing-full.jpg";

/**
 * Ends with a slash: without it the host answers preview services with
 * "Not found" for names that contain a dot, so no preview appears.
 */
export function profileShareUrl(identifier: string): string {
  const name = identifier.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  return `${PROFILE_SHARE_ORIGIN}/${encodeURIComponent(name).replace(/%40/g, "@")}/`;
}

/** Bump when the card design changes, so apps that remember a picture load the new one. */
export const CARD_VERSION = "13";

/** The worker that draws the picture (cloudflare-worker/share-preview.js); never handed out as a link. */
export function profileCardSourceUrl(username: string, version: string = CARD_VERSION): string {
  // The version asked for is passed on, so an address never serves another version's picture.
  const v = /^\d{1,4}$/.test(version) ? version : CARD_VERSION;
  return `https://id.vanity.box/card/${encodeURIComponent(username.trim().toLowerCase())}.jpg?v=${v}`;
}

/**
 * Wide (1200x630) link-preview image: the profile's header banner with the
 * avatar centred on it, rounded corners. A plain JPG file on vanity.box itself
 * (src/routes/api/public/og/$file.ts), the same kind of address as the
 * homepage picture, which every chat app is known to show.
 */
export function profilePreviewImageUrl(username: string): string {
  return `${PROFILE_SHARE_ORIGIN}/api/public/og/${encodeURIComponent(username.trim().toLowerCase())}.jpg?v=${CARD_VERSION}`;
}

const NON_PROFILE_PATHS = /^(messages|privacy-policy|terms-of-use|ud|index\.html)$/i;

/**
 * Profile name a path points at, or null for the homepage and other pages.
 * Decides whether a page is sent with profile or homepage preview tags.
 */
export function profileNameFromPath(pathname: string): string | null {
  const seg = pathname.replace(/^\/+|\/+$/g, "");
  if (!seg || seg.includes("/") || NON_PROFILE_PATHS.test(seg)) return null;
  let name: string;
  try { name = decodeURIComponent(seg); } catch { return null; }
  return /^[a-z0-9@_-]+(\.[a-z0-9@_-]+)*$/i.test(name) ? name : null;
}

const PREVIEW_FETCHER_REGEX = /bot|crawl|spider|preview|cardyb|facebook|whatsapp|slack|discord|telegram|linkedin|pinterest|embed|skype|signal|snapchat|vkshare|mastodon|curl|wget|python|okhttp|go-http|node|axios|fetch/i;

/** True for apps and services that read a page to build a link preview, false for a person's browser. */
export function isPreviewFetcher(userAgent: string | null | undefined): boolean {
  const ua = userAgent || "";
  if (!/^Mozilla\/5\.0 \((?!compatible)/i.test(ua)) return true;
  return PREVIEW_FETCHER_REGEX.test(ua);
}
