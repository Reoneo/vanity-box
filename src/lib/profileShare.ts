/**
 * Public profile link used when sharing: the profile's own vanity.box address.
 *
 * index.html rewrites the preview tags from the path before the app loads, so
 * preview services that render the page see the profile's avatar card there.
 */
export const PROFILE_SHARE_ORIGIN = "https://vanity.box";

/** Host that draws the avatar card; never handed out as a link. */
const CARD_HOST = "id.vanity.box";
const FALLBACK_IMAGE =
  "https://vanity.box/__l5e/assets-v1/01db8d78-2e8c-469d-8ef1-29b8840e7e8f/vanity-sharing-full.jpg";

/**
 * Ends with a slash: without it the host answers preview services with
 * "Not found" for names that contain a dot, so no preview appears.
 */
export function profileShareUrl(identifier: string): string {
  const name = identifier.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  return `${PROFILE_SHARE_ORIGIN}/${encodeURIComponent(name).replace(/%40/g, "@")}/`;
}

/**
 * Wide (1200x630) link-preview image: the avatar with rounded corners, centred
 * on the site's gold gradient. Served as a JPG without redirects.
 * Keep in sync with the inline preview script in index.html and
 * cloudflare-worker/share-preview.js.
 */
export function profilePreviewImageUrl(username: string): string {
  const card = `${CARD_HOST}/card/${encodeURIComponent(username.trim().toLowerCase())}.svg`;
  return `https://wsrv.nl/?url=${encodeURIComponent(card)}&w=1200&h=630&output=jpg&q=88&default=${encodeURIComponent(FALLBACK_IMAGE)}`;
}

const NON_PROFILE_PATHS = /^(messages|privacy-policy|terms-of-use|ud|index\.html)$/i;

/**
 * Profile name a path points at, or null for the homepage and other pages.
 * Same rules as the inline preview script in index.html, so the preview tags
 * never fall back to the homepage's while a profile is still loading.
 */
export function profileNameFromPath(pathname: string): string | null {
  const seg = pathname.replace(/^\/+|\/+$/g, "");
  if (!seg || seg.includes("/") || NON_PROFILE_PATHS.test(seg)) return null;
  let name: string;
  try { name = decodeURIComponent(seg); } catch { return null; }
  return /^[a-z0-9@_-]+(\.[a-z0-9@_-]+)*$/i.test(name) ? name : null;
}
