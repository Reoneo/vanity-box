/**
 * Public profile link used when sharing: the profile's own vanity.box address.
 *
 * index.html rewrites the preview tags from the path before the app loads, so
 * preview services that render the page see the profile's avatar card there.
 */
export const PROFILE_SHARE_ORIGIN = "https://vanity.box";

/** Host of the avatar card image only; never handed out as a link. */
const PREVIEW_IMAGE_ORIGIN = "https://id.vanity.box";

export function profileShareUrl(identifier: string): string {
  const name = identifier.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  return `${PROFILE_SHARE_ORIGIN}/${encodeURIComponent(name).replace(/%40/g, "@")}`;
}

/**
 * Wide (1200x630) link-preview image showing only the profile avatar, centred
 * on black, so profile previews use the same large card as the homepage.
 * Keep in sync with the inline preview script in index.html.
 */
export function profilePreviewImageUrl(username: string): string {
  return `${PREVIEW_IMAGE_ORIGIN}/og/${encodeURIComponent(username.trim().toLowerCase())}.jpg`;
}
