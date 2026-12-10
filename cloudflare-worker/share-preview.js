/**
 * Vanity.box share links — Cloudflare Worker bound to id.vanity.box/*.
 *
 * The apex is served by the app host, which answers every profile path with the
 * homepage head (and 404s dotted paths without a trailing slash), so chat apps
 * that do not run JavaScript never see a profile preview there. This host is
 * the one place we control the response:
 *   - link-preview fetchers get a small HTML page with the profile's tags;
 *   - people are redirected to https://vanity.box/<name>/;
 *   - the page names the 1200x630 avatar card image directly, because several
 *     preview fetchers do not follow redirects for images; /og/<name>.jpg
 *     redirects to the same card for the app's own client-side tags.
 */

const SITE = "https://vanity.box";
const SHARE_HOST = "https://id.vanity.box";
const OG_IMAGE_FN = "https://gdjjboorqviobvvygpca.supabase.co/functions/v1/og-image";
const FALLBACK_IMAGE = `${SITE}/__l5e/assets-v1/01db8d78-2e8c-469d-8ef1-29b8840e7e8f/vanity-sharing-full.jpg`;

const NAME_REGEX = /^[a-z0-9@_-]+(?:\.[a-z0-9@_-]+)*$/;
const PREVIEW_FETCHER_REGEX = /bot|crawl|spider|preview|cardyb|facebook|whatsapp|slack|discord|telegram|linkedin|pinterest|embed|skype|signal|snapchat|vkshare|mastodon|curl|wget|python|okhttp|go-http|node|axios|fetch/i;

export function isPreviewFetcher(userAgent) {
  const ua = userAgent || "";
  // Anything that is not clearly a real browser gets the preview page.
  if (!/^Mozilla\/5\.0 \((?!compatible)/i.test(ua)) return true;
  return PREVIEW_FETCHER_REGEX.test(ua);
}

export function parseProfileName(segment) {
  let name;
  try { name = decodeURIComponent(segment || ""); } catch { return null; }
  name = name.trim().toLowerCase();
  if (!name || name.length > 120 || !NAME_REGEX.test(name)) return null;
  return name;
}

export function titleCase(name) {
  return name.split(".").map((p) => (p ? p[0].toUpperCase() + p.slice(1) : p)).join(".");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

export function previewHtml(name, image) {
  // Raw wallet addresses keep their casing rules; names are shown in Title Case.
  const display = name.includes(".") ? titleCase(name) : name;
  const profileUrl = `${SITE}/${encodeURIComponent(name)}/`;
  const shareUrl = `${SHARE_HOST}/${encodeURIComponent(name)}`;
  const title = `${display} — Vanity ID | Web3 Profile`;
  const desc = `Explore ${display}'s Vanity ID: linked blockchain wallets, social links, NFTs and Web3 activity on Vanity.box.`;
  const e = escapeHtml;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<title>${e(title)}</title>
<meta name="description" content="${e(desc)}" />
<link rel="canonical" href="${e(profileUrl)}" />
<meta property="og:site_name" content="Vanity.box" />
<meta property="og:type" content="profile" />
<meta property="og:title" content="${e(title)}" />
<meta property="og:description" content="${e(desc)}" />
<meta property="og:url" content="${e(shareUrl)}" />
<meta property="og:image" content="${e(image)}" />
<meta property="og:image:secure_url" content="${e(image)}" />
<meta property="og:image:type" content="image/jpeg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${e(display)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${e(title)}" />
<meta name="twitter:description" content="${e(desc)}" />
<meta name="twitter:image" content="${e(image)}" />
<script>location.replace(${JSON.stringify(profileUrl)});</script>
</head><body><a href="${e(profileUrl)}">${e(display)} on Vanity.box</a></body></html>`;
}

/** Wide avatar card URL, or null when the profile has no usable avatar. */
async function resolveCardUrl(name) {
  try {
    const r = await fetch(`${OG_IMAGE_FN}?username=${encodeURIComponent(name)}`, {
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
    });
    const location = r.headers.get("location");
    if (!location || r.status < 300 || r.status >= 400) return null;
    if (location.includes("vanity-sharing")) return null;
    if (location.startsWith("https://wsrv.nl/")) return location;
    return `https://wsrv.nl/?url=${encodeURIComponent(location)}&w=1200&h=630&fit=contain&cbg=000000&output=jpg&q=85`;
  } catch {
    return null;
  }
}

/** The image URL chat apps load: the wide avatar card, else the homepage card. */
async function previewImageUrl(name) {
  return (await resolveCardUrl(name)) || FALLBACK_IMAGE;
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const segs = url.pathname.split("/").filter(Boolean);

    if (segs.length === 2 && segs[0] === "og") {
      const name = parseProfileName(segs[1].replace(/\.jpe?g$/i, ""));
      if (!name) return new Response("Not found", { status: 404 });
      // The image service refuses requests made from here, so send the app to it.
      return new Response(null, {
        status: 302,
        headers: { location: await previewImageUrl(name), "cache-control": "public, max-age=600" },
      });
    }

    const name = segs.length === 1 ? parseProfileName(segs[0]) : null;
    if (!name) return Response.redirect(`${SITE}/`, 302);

    if (!isPreviewFetcher(request.headers.get("user-agent"))) {
      return Response.redirect(`${SITE}/${encodeURIComponent(name)}/`, 302);
    }
    return new Response(previewHtml(name, await previewImageUrl(name)), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
    });
  },
};
