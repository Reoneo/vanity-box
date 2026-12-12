import { imageUrl, webUrl, type PostPreview } from "@/lib/postPreview";

/** Bluesky's public read service: no key, and its limit is per visitor. */
const BLUESKY_API = "https://public.api.bsky.app/xrpc";

export interface BlueskyPost {
  uri: string;
  /** The post on bsky.app. */
  url: string;
  text: string;
  /** When it reached this profile's feed: the repost time for reposts. */
  timestamp: string;
  author: { did: string; handle: string; displayName: string; avatar: string };
  /** True when the profile reposted someone else's post. */
  reposted: boolean;
  image: string | null;
  images: Array<{ url: string; fallback: string | undefined; alt: string }>;
  preview: PostPreview | null;
  replyCount: number;
  repostCount: number;
  likeCount: number;
}

export interface BlueskyPage {
  posts: BlueskyPost[];
  cursor: string | null;
}

const HANDLE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/**
 * The Bluesky handles a profile name can own, in the order to try them: the
 * name itself (Bluesky verifies a domain handle with its owner), the
 * vanity.box handle of a .vanity name, then the handle listed on the profile.
 */
export function blueskyHandleCandidates(name: string | null | undefined, linkedHandle?: string | null): string[] {
  const clean = (value: string | null | undefined) =>
    String(value ?? "")
      .trim()
      .toLowerCase()
      .replace(/^@/, "");
  const domain = clean(name);
  const out: string[] = [];
  const add = (handle: string) => {
    if (HANDLE.test(handle) && !out.includes(handle)) out.push(handle);
  };
  add(domain);
  if (/^[a-z0-9-]+\.vanity$/.test(domain)) add(`${domain.slice(0, -".vanity".length)}.vanity.box`);
  add(clean(linkedHandle));
  return out;
}

const text = (value: unknown) => (typeof value === "string" ? value : "");
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

function postImages(embed: any): BlueskyPost["images"] {
  if (!embed || typeof embed !== "object") return [];
  const media = embed.media && typeof embed.media === "object" ? embed.media : embed;
  const list = Array.isArray(media.images) ? media.images : Array.isArray(media.items) ? media.items : [];
  return list.flatMap((item: any) => {
    const url = imageUrl(item.fullsize) || imageUrl(item.thumb);
    return url ? [{ url, fallback: imageUrl(item.thumb) ?? undefined, alt: text(item.alt) }] : [];
  });
}

function externalPreview(embed: any): PostPreview | null {
  const external = embed?.external ?? embed?.media?.external;
  const url = webUrl(external?.uri);
  if (!url) return null;
  return {
    url,
    image: imageUrl(external?.thumb),
    title: text(external?.title),
    description: text(external?.description),
  };
}

/** One entry of Bluesky's author feed as a post card; null when it is unusable. */
export function toBlueskyPost(entry: any): BlueskyPost | null {
  const post = entry?.post;
  const uri = text(post?.uri);
  const handle = text(post?.author?.handle);
  const created = text(post?.record?.createdAt) || text(post?.indexedAt);
  if (!uri || !handle || !created) return null;
  const reposted = text(entry?.reason?.$type).endsWith("#reasonRepost");
  const rkey = uri.split("/").pop() ?? "";
  const images = postImages(post.embed);
  return {
    uri,
    url: `https://bsky.app/profile/${handle}/post/${rkey}`,
    text: text(post.record?.text),
    timestamp: (reposted && text(entry.reason?.indexedAt)) || created,
    author: {
      did: text(post.author.did),
      handle,
      displayName: text(post.author.displayName) || handle,
      avatar: text(post.author.avatar),
    },
    reposted,
    image: images[0]?.url ?? imageUrl(post.embed?.thumbnail),
    images,
    preview: externalPreview(post.embed),
    replyCount: count(post.replyCount),
    repostCount: count(post.repostCount),
    likeCount: count(post.likeCount),
  };
}

/** One page of an account's posts, or null when Bluesky has no such account. */
export async function fetchBlueskyPage(
  actor: string,
  cursor: string | null,
  limit: number,
  signal: AbortSignal,
): Promise<BlueskyPage | null> {
  const params = new URLSearchParams({ actor, limit: String(limit), filter: "posts_no_replies" });
  if (cursor) params.set("cursor", cursor);
  const response = await fetch(`${BLUESKY_API}/app.bsky.feed.getAuthorFeed?${params}`, { signal });
  if (response.status === 400) return null;
  if (!response.ok) throw new Error(`Bluesky feed unavailable (${response.status})`);
  const data: any = await response.json();
  const posts = (Array.isArray(data?.feed) ? data.feed : [])
    .map(toBlueskyPost)
    .filter((post: BlueskyPost | null): post is BlueskyPost => post !== null);
  return { posts, cursor: text(data?.cursor) || null };
}
