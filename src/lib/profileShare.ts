/**
 * Public profile link used when sharing.
 *
 * Shared links go through id.vanity.box (cloudflare-worker/share-preview.js):
 * the main site serves the homepage details to chat apps for every profile and
 * 404s dotted paths without a trailing slash, so only that host can give each
 * profile its own avatar preview. People who open the link land on the profile.
 */
export const PROFILE_SHARE_ORIGIN = "https://id.vanity.box";

export function profileShareUrl(identifier: string): string {
  const name = identifier.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  return `${PROFILE_SHARE_ORIGIN}/${encodeURIComponent(name).replace(/%40/g, "@")}`;
}

/**
 * Wide (1200x630) link-preview image showing only the profile avatar, centred
 * on black, so profile previews use the same large card as the homepage.
 */
export function profilePreviewImageUrl(username: string): string {
  return `${PROFILE_SHARE_ORIGIN}/og/${encodeURIComponent(username.trim().toLowerCase())}.jpg`;
}
