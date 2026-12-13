import type { FarcasterEmbed } from "@/types/farcaster";

export interface PostPreview {
  url: string;
  image: string | null;
  title: string;
  description: string;
}

export function webUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

/** Image requests must not be mixed content on the HTTPS profile page. */
export function imageUrl(value: unknown): string | null {
  const valueUrl = webUrl(value);
  if (!valueUrl) return null;
  const url = new URL(valueUrl);
  if (url.protocol === "http:") url.protocol = "https:";
  return url.href;
}

/** Metadata can still be pending even when the attachment is already usable. */
export function farcasterImages(embeds: FarcasterEmbed[]): string[] {
  return [...new Set(embeds.flatMap((embed) => {
    const url = imageUrl(embed.url);
    if (!url || embed.metadata?.html) return [];
    const metadata = embed.metadata;
    // Phone photos arrive as .heic on picture hosts that convert them for the browser.
    return metadata?.content_type?.startsWith("image/") || metadata?.image ||
      /\.(avif|jpe?g|png|gif|webp|svg|heic|heif)(?:[?#]|$)/i.test(url) ||
      /\/image\/upload\//.test(new URL(url).pathname) || new URL(url).hostname === "imagedelivery.net" ? [url] : [];
  }))];
}

/** Use the networks' resolved metadata; do not fetch arbitrary post URLs. */
export function farcasterPreviews(embeds: FarcasterEmbed[]): PostPreview[] {
  const seen = new Set<string>();
  return embeds.flatMap((embed) => {
    const url = webUrl(embed.url);
    const html = embed.metadata?.html;
    if (!url || !html || seen.has(url)) return [];
    seen.add(url);
    const images = html.ogImage;
    const image = Array.isArray(images)
      ? images.map((item) => imageUrl(typeof item === "string" ? item : item.url)).find(Boolean) ?? null
      : imageUrl(images);
    return [{ url, image, title: html.ogTitle || "", description: html.ogDescription || "" }];
  });
}