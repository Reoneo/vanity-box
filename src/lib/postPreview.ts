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
      ? images.map((item) => webUrl(typeof item === "string" ? item : item.url)).find(Boolean) ?? null
      : webUrl(images);
    return [{ url, image, title: html.ogTitle || "", description: html.ogDescription || "" }];
  });
}