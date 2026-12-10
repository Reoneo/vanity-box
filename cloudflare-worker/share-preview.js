/**
 * Vanity.box share links — Cloudflare Worker bound to id.vanity.box/*.
 *
 * The apex is served by the app host, which answers every profile path with the
 * homepage head (and 404s dotted paths without a trailing slash), so chat apps
 * that do not run JavaScript never see a profile preview there. This host is
 * the one place we control the response:
 *   - link-preview fetchers get a small HTML page with the profile's tags;
 *   - people are redirected to https://vanity.box/<name>/;
 *   - /card/<name>.svg draws the 1200x630 card (profile header banner, rounded avatar)
 *     with the avatar embedded; pages name vanity.box/api/public/og/<name>.jpg,
 *     which streams the JPG rendering of it
 *     directly, because preview fetchers need a raster image without redirects.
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

/** Card colours when a profile has no header banner: the site's gold gradient. */
const GOLD = "#D4AF37";
const GOLD_LIGHT = "#F4E4BC";
const CARD_W = 1200;
const CARD_H = 630;
// 75% of the card height, then a further 10% smaller.
const AVATAR_SIZE = Math.round(Math.round(CARD_H * 0.75) * 0.9);
const AVATAR_RADIUS = 58;
const CARD_VERSION = "3";
// The banners the profile page shows when a profile has none of its own (or its own no longer loads).
// Card-sized JPG copies in public/share/, because the card can only embed raster images.
const DEFAULT_ENS_BANNER = `${SITE}/share/default-ens-header.jpg`;
const DEFAULT_BANNER = `${SITE}/share/default-header.jpg`;
const DEFAULT_AVATAR = `${SITE}/share/default-avatar.jpg`;

export function defaultBannerUrl(name) {
  return /\.(eth|box)$/.test(name) ? DEFAULT_ENS_BANNER : DEFAULT_BANNER;
}
const MAX_AVATAR_BYTES = 3_000_000;

/** Image URL chat apps load: the image service turns the card drawing into a JPG. */
export function cardImageUrl(name) {
  // Same address profile pages name (src/lib/profileShare.ts): a plain .jpg on vanity.box.
  return `${SITE}/api/public/og/${encodeURIComponent(name).replace(/%40/g, "@")}.jpg?v=${CARD_VERSION}`;
}

/** Raster type from the file's first bytes; null for anything the card cannot embed. */
export function sniffImageType(bytes) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) return "image/gif";
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return "image/webp";
  return null;
}

function toBase64(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

/**
 * The profile's header banner filling the card (the site's gold gradient only
 * if no banner can be loaded), with the avatar centred on it with rounded corners.
 */
export function cardSvg(avatarDataUri, bannerDataUri) {
  const x = (CARD_W - AVATAR_SIZE) / 2;
  const y = (CARD_H - AVATAR_SIZE) / 2;
  const box = `x="${x}" y="${y}" width="${AVATAR_SIZE}" height="${AVATAR_SIZE}"`;
  const round = `rx="${AVATAR_RADIUS}" ry="${AVATAR_RADIUS}"`;
  const background = bannerDataUri
    ? `<image x="0" y="0" width="${CARD_W}" height="${CARD_H}" preserveAspectRatio="xMidYMid slice" xlink:href="${bannerDataUri}"/>`
    : `<rect width="${CARD_W}" height="${CARD_H}" fill="url(#gold)"/>`;
  const avatar = avatarDataUri
    ? `<rect x="${x}" y="${y + 10}" width="${AVATAR_SIZE}" height="${AVATAR_SIZE}" ${round} fill="#000000" opacity="0.25"/>
<rect ${box} ${round} fill="#000000"/>
<image ${box} preserveAspectRatio="xMidYMid slice" clip-path="url(#round)" xlink:href="${avatarDataUri}"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
<defs>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${GOLD}"/><stop offset="0.5" stop-color="${GOLD_LIGHT}"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
<clipPath id="round"><rect ${box} ${round}/></clipPath>
</defs>
${background}
${avatar}
</svg>`;
}

/** Card without an avatar: the homepage artwork, full size. */
export function fallbackSvg(imageDataUri) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${CARD_W}" height="${CARD_H}" viewBox="0 0 ${CARD_W} ${CARD_H}">
<image x="0" y="0" width="${CARD_W}" height="${CARD_H}" preserveAspectRatio="xMidYMid slice" xlink:href="${imageDataUri}"/>
</svg>`;
}

async function imageDataUri(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) return null;
    const length = Number(r.headers.get("content-length") || 0);
    if (length > MAX_AVATAR_BYTES) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > MAX_AVATAR_BYTES) return null;
    const type = sniffImageType(bytes);
    return type ? `data:${type};base64,${toBase64(bytes)}` : null;
  } catch {
    return null;
  }
}

/** The profile's own avatar address, or null when it has none. */
async function resolveAvatarUrl(name) {
  try {
    const r = await fetch(`${OG_IMAGE_FN}?username=${encodeURIComponent(name)}`, {
      redirect: "manual",
      signal: AbortSignal.timeout(7000),
    });
    const location = r.headers.get("location");
    if (!location || r.status < 300 || r.status >= 400) return null;
    if (location.includes("vanity-sharing")) return null;
    if (location.startsWith("https://wsrv.nl/")) return new URL(location).searchParams.get("url");
    return location;
  } catch {
    return null;
  }
}

export function mediaUrl(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (raw.startsWith("ipfs://ipfs/")) return `https://ipfs.io/ipfs/${raw.slice(12)}`;
  if (raw.startsWith("ipfs://")) return `https://ipfs.io/ipfs/${raw.slice(7)}`;
  if (raw.startsWith("ar://")) return `https://arweave.net/${raw.slice(5)}`;
  return /^https:\/\//i.test(raw) ? raw : null;
}

async function json(url) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** The profile's own header banner, or null when it has none. */
async function resolveBannerUrl(name) {
  const [bio, ud] = await Promise.all([
    json(`https://api.web3.bio/profile/${encodeURIComponent(name)}`),
    /\.(eth|box|hl|iota)$/.test(name) ? null : json(`https://api.unstoppabledomains.com/profile/public/${encodeURIComponent(name)}`),
  ]);
  if (Array.isArray(bio)) {
    const own = bio.find((p) => p && String(p.identity).toLowerCase() === name && p.header);
    if (own) return mediaUrl(own.header);
  }
  const profile = ud && ud.profile;
  return profile ? mediaUrl(profile.coverPath || profile.coverUrl) : null;
}

/** Banner cropped to the card by the image service, so the drawing stays small. */
async function bannerDataUri(url) {
  if (url.startsWith(`${SITE}/share/`)) return imageDataUri(url); // already card-sized
  const sized = `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${CARD_W}&h=${CARD_H}&fit=cover&output=jpg&q=82`;
  return (await imageDataUri(sized)) || (await imageDataUri(url));
}

async function cardResponse(name) {
  const [avatarUrl, bannerUrl] = await Promise.all([resolveAvatarUrl(name), resolveBannerUrl(name)]);
  const [ownAvatar, ownBanner] = await Promise.all([
    avatarUrl ? imageDataUri(avatarUrl) : null,
    bannerUrl ? bannerDataUri(bannerUrl) : null,
  ]);
  // Same rules as the profile page: its own picture and banner, else the site's default ones.
  const [avatar, banner] = await Promise.all([
    ownAvatar || imageDataUri(DEFAULT_AVATAR),
    ownBanner || bannerDataUri(defaultBannerUrl(name)),
  ]);
  let svg;
  if (avatar) {
    svg = cardSvg(avatar, banner);
  } else {
    const artwork = await imageDataUri(FALLBACK_IMAGE);
    if (!artwork) return Response.redirect(FALLBACK_IMAGE, 302);
    svg = fallbackSvg(artwork);
  }
  return new Response(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml",
      // Short for cards without an avatar, so a newly set avatar shows up soon.
      "cache-control": ownAvatar ? "public, max-age=3600" : "public, max-age=300",
      "access-control-allow-origin": "*",
    },
  });
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const segs = url.pathname.split("/").filter(Boolean);

    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nAllow: /\n", { headers: { "content-type": "text/plain" } });
    }

    // Card drawing the image service turns into the preview JPG.
    if (segs.length === 2 && segs[0] === "card") {
      const name = parseProfileName(segs[1].replace(/\.svg$/i, ""));
      if (!name) return new Response("Not found", { status: 404 });
      return cardResponse(name);
    }

    // Older image address: send it on to the same card.
    if (segs.length === 2 && segs[0] === "og") {
      const name = parseProfileName(segs[1].replace(/\.jpe?g$/i, ""));
      if (!name) return new Response("Not found", { status: 404 });
      return new Response(null, {
        status: 302,
        headers: { location: cardImageUrl(name), "cache-control": "public, max-age=600" },
      });
    }

    const name = segs.length === 1 ? parseProfileName(segs[0]) : null;
    if (!name) return Response.redirect(`${SITE}/`, 302);

    if (!isPreviewFetcher(request.headers.get("user-agent"))) {
      return Response.redirect(`${SITE}/${encodeURIComponent(name)}/`, 302);
    }
    return new Response(previewHtml(name, cardImageUrl(name)), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
    });
  },
};
