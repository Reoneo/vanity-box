import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { FarcasterCast } from "@/types/farcaster";

const Input = z.object({
  hash: z.string().regex(/^0x[a-f0-9]{40}$/i),
  cursor: z.string().max(600).optional(),
});

type RepliesResult = { casts: FarcasterCast[]; cursor: string | null; error: string | null };

const text = (value: unknown) => (typeof value === "string" ? value : "");
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/* eslint-disable @typescript-eslint/no-explicit-any */
function toUser(raw: any): FarcasterCast["author"] {
  const wallets = Array.isArray(raw?.verified_addresses?.eth_addresses)
    ? raw.verified_addresses.eth_addresses.filter((a: unknown) => typeof a === "string").slice(0, 5)
    : [];
  const primary = text(raw?.verified_addresses?.primary?.eth_address);
  return {
    fid: count(raw?.fid),
    username: text(raw?.username),
    display_name: text(raw?.display_name) || text(raw?.username),
    pfp_url: text(raw?.pfp_url),
    ...(text(raw?.custody_address) ? { custody_address: text(raw.custody_address) } : {}),
    verified_addresses: { eth_addresses: wallets, ...(primary ? { primary: { eth_address: primary } } : {}) },
  };
}

function toCast(raw: any): FarcasterCast {
  return {
    hash: text(raw?.hash),
    thread_hash: text(raw?.thread_hash),
    parent_hash: text(raw?.parent_hash) || null,
    parent_author: null,
    author: toUser(raw?.author),
    text: text(raw?.text),
    timestamp: text(raw?.timestamp),
    embeds: (Array.isArray(raw?.embeds) ? raw.embeds : [])
      .filter((e: any) => typeof e?.url === "string")
      .slice(0, 4)
      .map((e: any) => ({
        url: e.url,
        ...(typeof e?.metadata?.content_type === "string" ? { metadata: { content_type: e.metadata.content_type } } : {}),
      })),
    reactions: { likes_count: count(raw?.reactions?.likes_count), recasts_count: count(raw?.reactions?.recasts_count) },
    replies: { count: count(raw?.replies?.count) },
    channel: null,
    mentioned_profiles: [],
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Comments on one Farcaster post: its direct replies, 25 at a time. */
export const getFarcasterReplies = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<RepliesResult> => {
    const key = process.env["NEYNAR_API_KEY"];
    if (!key) return { casts: [], cursor: null, error: "Comments are unavailable" };
    try {
      const url = new URL("https://api.neynar.com/v2/farcaster/cast/conversation");
      url.searchParams.set("identifier", data.hash);
      url.searchParams.set("type", "hash");
      url.searchParams.set("reply_depth", "1");
      url.searchParams.set("include_chronological_parent_casts", "false");
      url.searchParams.set("limit", "25");
      if (data.cursor) url.searchParams.set("cursor", data.cursor);
      const response = await fetch(url, {
        headers: { accept: "application/json", api_key: key },
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok) {
        console.error("Farcaster comments request failed:", response.status, (await response.text()).slice(0, 300));
        return { casts: [], cursor: null, error: "Comments are unavailable" };
      }
      const body = (await response.json()) as {
        conversation?: { cast?: { direct_replies?: unknown[] } };
        next?: { cursor?: string | null };
      };
      const replies = Array.isArray(body.conversation?.cast?.direct_replies) ? body.conversation.cast.direct_replies : [];
      return {
        casts: replies.map(toCast).filter((c) => c.hash),
        cursor: typeof body.next?.cursor === "string" && body.next.cursor ? body.next.cursor : null,
        error: null,
      };
    } catch (error) {
      console.error("Farcaster comments request failed:", error);
      return { casts: [], cursor: null, error: "Comments are unavailable" };
    }
  });
