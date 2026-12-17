export interface YoutubeVideo {
  id: string;
  title: string;
  description: string;
  /** ISO date the video was published. */
  published: string;
  thumbnail: string;
  views: number | null;
  url: string;
}

export interface YoutubeChannel {
  id: string;
  title: string;
  url: string;
}

export interface YoutubeUploads {
  channel: YoutubeChannel | null;
  videos: YoutubeVideo[];
  error: string | null;
}

/** Where a profile's YouTube record points: a channel ID, or a channel page still to be looked up. */
export type YoutubeChannelRef = { id: string } | { page: string };

const CHANNEL_ID = /^UC[\w-]{22}$/;
const NAME = /^[\p{L}\p{N}._-]{1,100}$/u;
const HOSTS = /^(www\.|m\.|music\.)?youtube\.com$/i;

/**
 * Reads a YouTube record as written on a profile: a channel address
 * (youtube.com/@name, /channel/UC…, /c/name, /user/name, on any YouTube host),
 * a bare channel ID, or a handle with or without the @. Anything else, such as
 * a link to one video, is not a channel and gives null.
 */
export function youtubeChannelRef(value: string | null | undefined): YoutubeChannelRef | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  if (CHANNEL_ID.test(raw)) return { id: raw };

  let segments: string[] | null = null;
  if (/^(https?:)?\/\//i.test(raw) || /^([\w-]+\.)?youtube\.com\//i.test(raw)) {
    try {
      const url = new URL(raw.replace(/^(https?:)?\/\//i, "https://").replace(/^(?!https:\/\/)/, "https://"));
      if (!HOSTS.test(url.hostname)) return null;
      segments = url.pathname.split("/").filter(Boolean).map((part) => {
        try { return decodeURIComponent(part); } catch { return part; }
      });
    } catch {
      return null;
    }
  }

  if (!segments) {
    const handle = raw.replace(/^@/, "");
    return NAME.test(handle) ? { page: `@${encodeURIComponent(handle)}` } : null;
  }
  const [first = "", second = ""] = segments;
  if (first.startsWith("@")) {
    const handle = first.slice(1);
    return NAME.test(handle) ? { page: `@${encodeURIComponent(handle)}` } : null;
  }
  if (first === "channel") return CHANNEL_ID.test(second) ? { id: second } : null;
  if (first === "c" || first === "user") {
    return NAME.test(second) ? { page: `${first}/${encodeURIComponent(second)}` } : null;
  }
  return null;
}

const decodeXml = (text: string) =>
  text
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

const tag = (xml: string, name: string) => {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(xml);
  return match?.[1] ? decodeXml(match[1]).trim() : "";
};

/** A channel's uploads as listed in YouTube's public channel feed, newest first. */
export function parseYoutubeFeed(xml: string): { channel: YoutubeChannel | null; videos: YoutubeVideo[] } {
  const [head = "", ...entries] = xml.split("<entry>");
  const channelId = /channel_id=(UC[\w-]{22})/.exec(head)?.[1] ?? /\/channel\/(UC[\w-]{22})/.exec(head)?.[1] ?? "";
  const channel = channelId
    ? { id: channelId, title: tag(head, "title"), url: `https://www.youtube.com/channel/${channelId}` }
    : null;
  const videos: YoutubeVideo[] = [];
  for (const entry of entries) {
    const id = tag(entry, "yt:videoId");
    if (!/^[\w-]{6,20}$/.test(id)) continue;
    const views = /<media:statistics[^>]*\sviews="(\d+)"/.exec(entry)?.[1];
    videos.push({
      id,
      title: tag(entry, "title"),
      description: tag(entry, "media:description"),
      published: tag(entry, "published"),
      thumbnail: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      views: views ? Number(views) : null,
      url: `https://www.youtube.com/watch?v=${id}`,
    });
  }
  videos.sort((a, b) => (new Date(b.published).getTime() || 0) - (new Date(a.published).getTime() || 0));
  return { channel, videos };
}
