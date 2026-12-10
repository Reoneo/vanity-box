/**
 * Public profile link used when sharing.
 *
 * The host answers `/<name.tld>` with a plain "Not found" because a dotted last
 * segment looks like a file request, while `/<name.tld>/` serves the app (and
 * its link preview). Shared links therefore always end with a slash.
 */
export function profileShareUrl(origin: string, identifier: string): string {
  const base = origin.replace(/\/+$/, "");
  const name = identifier.trim().replace(/^\/+|\/+$/g, "");
  return `${base}/${encodeURIComponent(name).replace(/%40/g, "@")}/`;
}

/**
 * Wide (1200x630) link-preview image showing only the profile avatar, centred
 * on black, so profile previews use the same large card as the homepage.
 */
export function profilePreviewImageUrl(supabaseUrl: string, username: string): string {
  return `${supabaseUrl.replace(/\/+$/, "")}/functions/v1/og-image?username=${encodeURIComponent(username.trim().toLowerCase())}`;
}
