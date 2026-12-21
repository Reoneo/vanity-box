/**
 * Vanity.box share links — Cloudflare Worker bound to id.vanity.box/*.
 *
 * The apex is served by the app host, which answers every profile path with the
 * homepage head (and 404s dotted paths without a trailing slash), so chat apps
 * that do not run JavaScript never see a profile preview there. This host is
 * the one place we control the response:
 *   - link-preview fetchers get a small HTML page with the profile's tags;
 *   - people are redirected to https://vanity.box/<name>/;
 *   - /card/<name>.jpg is the 1200x630 preview picture (profile header banner,
 *     rounded avatar). It is drawn as an SVG (/card/<name>.svg) and turned into
 *     a JPG here by share-preview-entry.js, because the wsrv.nl image service
 *     answers 403 to workers. vanity.box passes the JPG on from its own address
 *     (src/routes/api/public/og/$file.ts), like the homepage picture.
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

/** A bio as one line of preview text, at most 200 characters. */
export function cleanBio(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  return text.length > 200 ? `${text.slice(0, 199).trimEnd()}…` : text;
}

/** Preview wording: "Web3 Profile: <name>", with the bio underneath only when the profile has one. */
export function previewText(name, bio) {
  // Raw wallet addresses keep their casing rules; names are shown in Title Case.
  const display = name.includes(".") ? titleCase(name) : name;
  return { display, title: `Web3 Profile: ${display}`, description: cleanBio(bio) };
}

export function previewHtml(name, image, bio = "") {
  const { display, title, description } = previewText(name, bio);
  const profileUrl = `${SITE}/${encodeURIComponent(name)}/`;
  const shareUrl = `${SHARE_HOST}/${encodeURIComponent(name)}`;
  const e = escapeHtml;
  const descTags = (tags) => (description ? tags.map((t) => `${t}\n`).join("") : "");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8" />
<title>${e(title)}</title>
${descTags([`<meta name="description" content="${e(description)}" />`])}<link rel="canonical" href="${e(profileUrl)}" />
<meta property="og:site_name" content="Vanity.box" />
<meta property="og:type" content="profile" />
<meta property="og:title" content="${e(title)}" />
${descTags([`<meta property="og:description" content="${e(description)}" />`])}<meta property="og:url" content="${e(shareUrl)}" />
<meta property="og:image" content="${e(image)}" />
<meta property="og:image:secure_url" content="${e(image)}" />
<meta property="og:image:type" content="image/jpeg" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta property="og:image:alt" content="${e(display)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${e(title)}" />
${descTags([`<meta name="twitter:description" content="${e(description)}" />`])}<meta name="twitter:image" content="${e(image)}" />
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
const CARD_VERSION = "13";
// The banners the profile page shows when a profile has none of its own (or its own no longer loads).
// Card-sized JPG copies in public/share/, because the card can only embed raster images.
const DEFAULT_ENS_BANNER = `${SITE}/share/default-ens-header.jpg`;
const DEFAULT_BANNER = `${SITE}/share/default-header.jpg`;
const DEFAULT_AVATAR = `${SITE}/share/default-avatar.jpg`;

export function defaultBannerUrl(name) {
  return /\.(eth|box)$/.test(name) ? DEFAULT_ENS_BANNER : DEFAULT_BANNER;
}
const MAX_AVATAR_BYTES = 3_000_000;

/** Image URL chat apps load: a plain JPG file on vanity.box itself, like the homepage picture. */
export function cardImageUrl(name) {
  return `${SITE}/api/public/og/${encodeURIComponent(name)}.jpg?v=${CARD_VERSION}`;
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

let convertWebp = null;

/** share-preview-entry.js supplies the WebP-to-JPG converter; without one a WebP picture is left out. */
export function setImageConverter(fn) {
  convertWebp = fn;
}

/**
 * A picture the card renderer can draw. It draws WebP as a black square, so a
 * WebP picture is turned into a JPG first, or left out when that fails.
 */
export async function embeddable(image) {
  if (!image || image.type !== "image/webp") return image;
  try {
    const bytes = convertWebp ? await convertWebp(image.bytes) : null;
    return bytes && sniffImageType(bytes) === "image/jpeg" ? { bytes, type: "image/jpeg" } : null;
  } catch {
    return null;
  }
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

/**
 * Unstoppable Domains serves a name's picture as a drawing that wraps the real
 * picture; the card can only embed plain pictures, so take the wrapped one out.
 */
export function embeddedRaster(text) {
  if (!/^\s*(<\?xml|<svg)/i.test(text)) return null;
  const found = [...text.matchAll(/data:image\/(?:png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)/g)];
  // The picture itself is the largest one embedded; small ones are decorations.
  const best = found.sort((a, b) => b[1].length - a[1].length)[0];
  if (!best) return null;
  try {
    const bin = atob(best[1]);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const type = sniffImageType(bytes);
    return type && bytes.length <= MAX_AVATAR_BYTES ? { bytes, type } : null;
  } catch {
    return null;
  }
}

/**
 * The picture an Unstoppable name (other than .vanity) shows on its page: the
 * owner's picture, else the name's own Unstoppable artwork.
 */
export function udAvatar(name, profileData) {
  if (!profileData) return null;
  const profile = profileData.profile || {};
  const records = profileData.records || {};
  const own = [profile.imagePath, profile.imageUrl, records["social.picture.value"], records["social.image.value"], records["ipfs.html.value"]]
    .map(mediaUrl)
    .find(Boolean);
  return own || `https://api.unstoppabledomains.com/metadata/image-src/${encodeURIComponent(name)}?withOverlay=false`;
}

/** Cloudinary's automatic format is often WebP/AVIF, which the JPG renderer cannot decode. */
export function rasterImageUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== "res.cloudinary.com" || !parsed.pathname.includes("/image/upload/")) return url;
    // An explicit final format also handles originals uploaded as HEIC or WebP.
    parsed.pathname = parsed.pathname.replace(/\/image\/upload\//, "/image/upload/f_jpg/").replace(/f_auto(?=[,/])/g, "f_jpg");
    return parsed.toString();
  } catch { return url; }
}

const IMAGE_REQUEST_HEADERS = {
  accept: "image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.8",
  "accept-language": "en-GB,en;q=0.9",
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

/** A picture's bytes and type, or null when it does not load in time or is not a picture. */
async function fetchImage(url, timeout) {
  try {
    // Asked for the way a browser asks: some image hosts never answer a bare request.
    const r = await fetch(url, { headers: IMAGE_REQUEST_HEADERS, signal: AbortSignal.timeout(timeout) });
    if (!r.ok) return null;
    const length = Number(r.headers.get("content-length") || 0);
    if (length > MAX_AVATAR_BYTES) return null;
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (bytes.length > MAX_AVATAR_BYTES) return null;
    const type = sniffImageType(bytes);
    if (type) return { bytes, type };
    return embeddedRaster(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

const IMAGE_COPY_SECONDS = 30 * 24 * 3600;

/**
 * A picture ready to embed in the card. Owners keep pictures on hosts that are
 * slow or drop requests from servers (postimg answers about one in three), so:
 *   - a copy of every picture that loaded is kept for a month under its own
 *     address, which changes when the owner picks a new picture;
 *   - a picture that does not load is asked for again through a public image
 *     relay, then once more directly, before the card goes without it.
 */
async function imageDataUri(url) {
  // Use the compatible URL for both retrieval and cache identity, not an old WebP copy.
  url = rasterImageUrl(url);
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(`${SHARE_HOST}/__picture?u=${encodeURIComponent(url)}`, { method: "GET" });
  let image = null;
  try {
    const kept = cache ? await cache.match(key) : null;
    if (kept) {
      const bytes = new Uint8Array(await kept.arrayBuffer());
      // Copies kept before WebP was converted are converted now, never embedded as they are.
      const copy = await embeddable({ bytes, type: sniffImageType(bytes) });
      if (copy?.type) return `data:${copy.type};base64,${toBase64(copy.bytes)}`;
    }
  } catch { /* fall through to loading it */ }
  const relay = `https://external-content.duckduckgo.com/iu/?u=${encodeURIComponent(url)}`;
  image = (await fetchImage(url, 8000)) || (await fetchImage(relay, 8000)) || (await fetchImage(url, 8000));
  image = await embeddable(image);
  if (!image) return null;
  try {
    if (cache) {
      await cache.put(key, new Response(image.bytes, {
        headers: { "content-type": image.type, "cache-control": `public, max-age=${IMAGE_COPY_SECONDS}` },
      }));
    }
  } catch { /* keeping a copy is a bonus */ }
  return `data:${image.type};base64,${toBase64(image.bytes)}`;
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

/** Prefer owner-set IPFS records; never mistake UD's generated domain artwork for an avatar. */
export function vanityMedia(profileData, metadata) {
  const profile = profileData?.profile || {};
  const records = { ...(profileData?.records || {}), ...(metadata?.properties?.records || metadata?.records || {}) };
  const select = (values) => {
    const urls = values.map(mediaUrl).filter((url) => url && !url.includes("api.unstoppabledomains.com/metadata/image-src/"));
    return urls.find((url) => url.includes("/ipfs/")) || urls[0] || null;
  };
  return {
    avatar: select([records["social.picture.value"], records["social.image.value"], records["ipfs.html.value"], profile.imageType === "default" ? null : profile.imagePath, profile.imageUrl]),
    banner: select([records["social.cover.value"], records["social.banner.value"], profile.coverPath, profile.coverUrl]),
  };
}

export const BACKEND_FN = "https://gdjjboorqviobvvygpca.supabase.co/functions/v1";
// Publishable key, the same one the site's pages carry.
export const BACKEND_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imdkampib29ycXZpb2J2dnlncGNhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc1NDY1NDIsImV4cCI6MjA3MzEyMjU0Mn0.88t9gQHYr2kWB3P0Prd1ehRTsP3hYemV6PEkOLQa7tE";
const IOTA_WALLET_REGEX = /^0x[a-f0-9]{64}$/;

async function backend(fn, body, timeout = 6000) {
  try {
    const r = await fetch(`${BACKEND_FN}/${fn}`, {
      method: "POST",
      headers: { apikey: BACKEND_KEY, authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeout),
    });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

/** Wallets a UD profile is owned by or verified for, lowercased, owner first. */
export function ownerWallets(profileData) {
  const found = [profileData?.metadata?.owner, ...(profileData?.cryptoVerifications || []).map((v) => v?.address)];
  return [...new Set(found.map((a) => String(a || "").toLowerCase()).filter((a) => /^0x[a-f0-9]{40}$/.test(a)))];
}

/** Avatar and header from a saved Vanity profile (the IPFS one the page shows). */
export function savedProfileMedia(saved) {
  return { avatar: mediaUrl(saved?.avatarUrl), banner: mediaUrl(saved?.headerUrl) };
}

/**
 * The Vanity profile linked to these wallets: the profile page shows its
 * avatar and header on a .vanity name, so the card has to read it too.
 */
async function linkedProfileMedia(wallets) {
  if (!wallets.length) return { avatar: null, banner: null };
  const linked = await backend("get-iota-name-by-evm", { evmAddresses: wallets, evmAddress: wallets[0] });
  const raw = String(linked?.iotaName || "").toLowerCase();
  if (!raw) return { avatar: null, banner: null };
  const wallet = raw.replace(/\.iota$/, "");
  if (IOTA_WALLET_REGEX.test(wallet)) return walletProfileMedia(wallet);
  const result = await backend("get-iota-onchain-profile", { name: raw.endsWith(".iota") ? raw : `${raw}.iota` });
  return savedProfileMedia(result?.success ? result.profile : null);
}

/** The saved Vanity profile of a raw IOTA wallet address. */
async function walletProfileMedia(wallet) {
  // Slow: it reads the saved profile from IPFS and checks it, often 4-7 seconds.
  const result = await backend("verify-profile-integrity", { iotaName: wallet }, 15000);
  return savedProfileMedia(result?.verified ? result.profile : null);
}

/**
 * What the profile page shows, for every kind of address it opens:
 *   avatar: the linked Vanity profile's picture first, then the name's own;
 *   header: the name's own first, then the linked Vanity profile's.
 * avatarFallback is the name's own picture, drawn when the linked one no longer loads.
 */
export function pageMedia(own, linked) {
  const avatar = linked.avatar || own.avatar || null;
  const avatarFallback = own.avatar && own.avatar !== avatar ? own.avatar : null;
  return { avatar, avatarFallback, banner: own.banner || linked.banner || null };
}

async function resolveProfileMedia(name) {
  // A raw IOTA wallet: its saved Vanity profile is all there is.
  if (IOTA_WALLET_REGEX.test(name)) return walletProfileMedia(name);
  if (name.endsWith(".iota")) {
    const [saved, avatar] = await Promise.all([
      backend("get-iota-onchain-profile", { name }),
      resolveAvatarUrl(name),
    ]);
    return pageMedia({ avatar, banner: null }, savedProfileMedia(saved?.success ? saved.profile : null));
  }
  if (name.endsWith(".vanity")) {
    const encoded = encodeURIComponent(name);
    const [profile, metadata] = await Promise.all([
      json(`https://api.unstoppabledomains.com/profile/public/${encoded}`),
      json(`https://api.unstoppabledomains.com/metadata/${encoded}`),
    ]);
    return pageMedia(vanityMedia(profile, metadata), await linkedProfileMedia(ownerWallets(profile)));
  }
  const [avatar, own] = await Promise.all([resolveAvatarUrl(name), resolveBannerAndWallets(name)]);
  // Unstoppable names keep their picture with Unstoppable; the older lookup misses the ones drawn from an NFT or the name's artwork.
  // A name with no picture of its own (many Base names) shows the one from its owner's linked account, as the page does.
  return pageMedia({ avatar: own.avatar || avatar || own.socialAvatar, banner: own.banner }, await linkedProfileMedia(own.wallets));
}

const EVM_WALLET_REGEX = /^0x[a-f0-9]{40}$/;

/**
 * The picture web3.bio lists for a name: the name's own entry first, then the
 * first linked account (Farcaster, Lens...) that has one.
 */
export function socialAvatar(name, entries) {
  const list = Array.isArray(entries) ? entries.filter(Boolean) : [];
  const own = list.find((p) => String(p.identity).toLowerCase() === name && mediaUrl(p.avatar));
  const any = own || list.find((p) => mediaUrl(p.avatar));
  return any ? mediaUrl(any.avatar) : null;
}

/** The profile's own header banner (null when it has none) and the wallets behind the name. */
async function resolveBannerAndWallets(name) {
  const [bio, ud] = await Promise.all([
    json(`https://api.web3.bio/profile/${encodeURIComponent(name)}`),
    /\.(eth|box|hl|iota)$/.test(name) || EVM_WALLET_REGEX.test(name) ? null : json(`https://api.unstoppabledomains.com/profile/public/${encodeURIComponent(name)}`),
  ]);
  const entries = Array.isArray(bio) ? bio.filter(Boolean) : [];
  const own = entries.find((p) => String(p.identity).toLowerCase() === name);
  const wallets = [name, own?.address, entries[0]?.address, ...ownerWallets(ud)]
    .map((a) => String(a || "").toLowerCase())
    .filter((a) => EVM_WALLET_REGEX.test(a));
  const profile = ud && ud.profile;
  const banner = (own?.header && mediaUrl(own.header)) || (profile ? mediaUrl(profile.coverPath || profile.coverUrl) : null);
  return { banner, avatar: udAvatar(name, ud), socialAvatar: socialAvatar(name, entries), wallets: [...new Set(wallets)] };
}

/** The bio a .vanity or other Unstoppable name shows on its page. */
export function udBio(profileData) {
  const records = profileData?.records || {};
  return profileData?.profile?.description || records["social.bio.value"] || records["ipfs.description"] || "";
}

/** The bio the profile page shows under the name; empty when the profile has none. */
async function resolveBio(name) {
  if (IOTA_WALLET_REGEX.test(name)) {
    const result = await backend("verify-profile-integrity", { iotaName: name }, 15000);
    return cleanBio(result?.verified ? result.profile?.bio : "");
  }
  if (name.endsWith(".iota")) {
    const saved = await backend("get-iota-onchain-profile", { name });
    return cleanBio(saved?.success ? saved.profile?.bio : "");
  }
  const encoded = encodeURIComponent(name);
  const udUrl = `https://api.unstoppabledomains.com/profile/public/${encoded}`;
  if (name.endsWith(".vanity")) return cleanBio(udBio(await json(udUrl)));
  const [bio, ud] = await Promise.all([
    json(`https://api.web3.bio/profile/${encoded}`),
    /\.(eth|box|hl)$/.test(name) || EVM_WALLET_REGEX.test(name) ? null : json(udUrl),
  ]);
  const entries = Array.isArray(bio) ? bio.filter(Boolean) : [];
  const own = entries.find((p) => String(p.identity).toLowerCase() === name) || entries[0];
  return cleanBio(own?.description || udBio(ud));
}

/** Bio as JSON for the app's profile pages; kept an hour (five minutes when empty). */
async function bioResponse(request, name, ctx) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(`${SHARE_HOST}/bio/${encodeURIComponent(name)}.json`);
  const hit = cache ? await cache.match(key) : null;
  if (hit) return hit;
  const bio = await resolveBio(name).catch(() => "");
  const response = new Response(JSON.stringify({ bio }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": `public, max-age=${bio ? 3600 : 300}`,
      "access-control-allow-origin": "*",
    },
  });
  if (cache && ctx) ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}

/** Banner for the card background; the drawing crops it to fill the card. */
async function bannerDataUri(url) {
  // Embedded as it is: the image service refuses requests from workers (403).
  return imageDataUri(url);
}

/** The card drawing for a profile, or null when not even the default pictures load. */
export async function buildCard(name) {
  const { avatar: avatarUrl, avatarFallback, banner: bannerUrl } = await resolveProfileMedia(name);
  const [firstAvatar, ownBanner] = await Promise.all([
    avatarUrl ? imageDataUri(avatarUrl) : null,
    bannerUrl ? bannerDataUri(bannerUrl) : null,
  ]);
  // The linked profile's picture can be a dead link: the name's own picture is drawn instead, as on the page.
  const ownAvatar = firstAvatar || (avatarFallback ? await imageDataUri(avatarFallback) : null);
  // Same rules as the profile page: its own picture and banner, else the site's default ones.
  const [avatar, banner] = await Promise.all([
    ownAvatar || (name.endsWith(".vanity") ? null : imageDataUri(DEFAULT_AVATAR)),
    ownBanner || bannerDataUri(defaultBannerUrl(name)),
  ]);
  let svg;
  if (avatar || name.endsWith(".vanity")) {
    svg = cardSvg(avatar, banner);
  } else {
    const artwork = await imageDataUri(FALLBACK_IMAGE);
    if (!artwork) return null;
    svg = fallbackSvg(artwork);
  }
  // A picture the profile has but that would not load (a slow host, or a dead link):
  // keep this card only briefly, so the next request tries the picture again.
  if ((avatarUrl && !ownAvatar) || (bannerUrl && !ownBanner)) return { svg, cacheControl: "public, max-age=120" };
  // Short for cards without an avatar, so a newly set avatar shows up soon.
  return { svg, cacheControl: ownAvatar ? "public, max-age=3600" : "public, max-age=300" };
}

/** The homepage picture itself, sent as a file: preview apps do not all follow redirects. */
async function fallbackJpg() {
  const r = await fetch(FALLBACK_IMAGE);
  return new Response(r.body, {
    status: r.ok ? 200 : 502,
    headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" },
  });
}

/**
 * The preview picture as a JPG file. Drawing costs time, so each finished
 * picture is kept in the edge cache under its own address (name + version).
 */
async function cardJpgResponse(request, name, rasterize, ctx) {
  const cache = typeof caches !== "undefined" ? caches.default : null;
  const key = new Request(new URL(request.url).toString(), { method: "GET" });
  const hit = cache ? await cache.match(key) : null;
  if (hit) return hit;
  try {
    const card = await buildCard(name);
    if (!card || !rasterize) return fallbackJpg();
    const jpg = await rasterize(card.svg);
    const response = new Response(jpg, {
      status: 200,
      headers: {
        "content-type": "image/jpeg",
        "content-length": String(jpg.byteLength),
        "cache-control": card.cacheControl,
        "access-control-allow-origin": "*",
      },
    });
    if (cache && ctx) ctx.waitUntil(cache.put(key, response.clone()));
    return response;
  } catch {
    return fallbackJpg();
  }
}

/** `rasterize(svg)` returns JPG bytes; share-preview-entry.js supplies it. */
export async function handle(request, ctx, rasterize) {
  {
    const url = new URL(request.url);
    const segs = url.pathname.split("/").filter(Boolean);

    if (url.pathname === "/robots.txt") {
      return new Response("User-agent: *\nAllow: /\n", { headers: { "content-type": "text/plain" } });
    }

    // The preview picture (.jpg), or the drawing it is made from (.svg).
    if (segs.length === 2 && segs[0] === "card") {
      const wantsJpg = /\.jpe?g$/i.test(segs[1]);
      const name = parseProfileName(segs[1].replace(/\.(svg|jpe?g)$/i, ""));
      if (!name) return new Response("Not found", { status: 404 });
      if (wantsJpg) return cardJpgResponse(request, name, rasterize, ctx);
      const card = await buildCard(name);
      if (!card) return Response.redirect(FALLBACK_IMAGE, 302);
      return new Response(card.svg, {
        status: 200,
        headers: { "content-type": "image/svg+xml", "cache-control": card.cacheControl, "access-control-allow-origin": "*" },
      });
    }

    // Older image address: the same picture.
    if (segs.length === 2 && segs[0] === "og") {
      const name = parseProfileName(segs[1].replace(/\.jpe?g$/i, ""));
      if (!name) return new Response("Not found", { status: 404 });
      return cardJpgResponse(request, name, rasterize, ctx);
    }

    if (segs.length === 2 && segs[0] === "bio") {
      const name = parseProfileName(segs[1].replace(/\.json$/i, ""));
      if (!name) return new Response("Not found", { status: 404 });
      return bioResponse(request, name, ctx);
    }

    const name = segs.length === 1 ? parseProfileName(segs[0]) : null;
    if (!name) return Response.redirect(`${SITE}/`, 302);

    if (!isPreviewFetcher(request.headers.get("user-agent"))) {
      return Response.redirect(`${SITE}/${encodeURIComponent(name)}/`, 302);
    }
    const { bio } = await (await bioResponse(request, name, ctx)).json();
    return new Response(previewHtml(name, cardImageUrl(name), bio), {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" },
    });
  }
}

export default {
  fetch: (request, _env, ctx) => handle(request, ctx, null),
};
