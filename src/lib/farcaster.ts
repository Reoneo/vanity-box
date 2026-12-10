import type { FarcasterCast, FarcasterUser } from "@/types/farcaster";

/**
 * The vanity.box profile a Farcaster user opens: their .eth username when they
 * have one, otherwise their main verified wallet. Null when neither exists.
 */
export function farcasterProfileTarget(user: FarcasterUser | null | undefined): string | null {
  const username = String(user?.username ?? "").trim().toLowerCase();
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/.test(username)) return username;
  const wallet =
    user?.verified_addresses?.primary?.eth_address ||
    user?.verified_addresses?.eth_addresses?.[0] ||
    user?.custody_address;
  return wallet && /^0x[a-fA-F0-9]{40}$/.test(wallet) ? wallet.toLowerCase() : null;
}

export interface ThreadReply {
  cast: FarcasterCast;
  /** Set when the reply answers another reply rather than the comment itself. */
  replyingTo: FarcasterUser | null;
}

/**
 * Every reply under one comment, in reading order (each reply followed by the
 * replies to it), as one flat list so deep threads never squeeze the text.
 */
export function threadReplies(comment: FarcasterCast): ThreadReply[] {
  const out: ThreadReply[] = [];
  const seen = new Set<string>([comment.hash]);
  const walk = (parent: FarcasterCast, top: boolean) => {
    for (const reply of parent.direct_replies ?? []) {
      if (seen.has(reply.hash)) continue;
      seen.add(reply.hash);
      out.push({ cast: reply, replyingTo: top ? null : parent.author });
      walk(reply, false);
    }
  };
  walk(comment, true);
  return out;
}
