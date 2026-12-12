import type { FarcasterFeedResponse } from "@/types/farcaster";

export interface FarcasterFeedInput {
  username?: string | undefined;
  fid?: number | undefined;
  walletAddress?: string | undefined;
  limit?: number | undefined;
  cursor?: string | undefined;
}

export type FarcasterFeedResult = FarcasterFeedResponse & { error: string | null };

/** Only public account data is returned; a missing account is a normal empty feed. */
export async function fetchFarcasterFeed(input: FarcasterFeedInput, apiKey: string | undefined): Promise<FarcasterFeedResult> {
  const empty: FarcasterFeedResult = { casts: [], next: null, error: null };
  const username = input.username?.trim().replace(/^@/, "");
  const wallet = input.walletAddress?.toLowerCase();
  if (!username && !input.fid && !wallet) return empty;
  if (!apiKey) return { ...empty, error: "Farcaster feed is temporarily unavailable" };

  const read = async (url: URL) => {
    const response = await fetch(url, {
      headers: { accept: "application/json", api_key: apiKey },
      signal: AbortSignal.timeout(15000),
    });
    return response;
  };

  try {
    let fid = input.fid;
    if (!fid) {
      const url = new URL(username
        ? "https://api.neynar.com/v2/farcaster/user/by_username"
        : "https://api.neynar.com/v2/farcaster/user/bulk-by-address");
      url.searchParams.set(username ? "username" : "addresses", username || wallet!);
      const response = await read(url);
      if (response.status === 404) return empty;
      if (!response.ok) throw new Error(`Account lookup returned ${response.status}`);
      const data = await response.json();
      fid = username ? data.user?.fid : data[wallet!]?.[0]?.fid;
      if (!Number.isSafeInteger(fid) || !fid || fid < 1) return empty;
    }

    const url = new URL("https://api.neynar.com/v2/farcaster/feed/user/casts");
    url.searchParams.set("fid", String(fid));
    const limit = Math.min(50, Math.max(1, input.limit ?? 25));
    url.searchParams.set("limit", String(limit));
    if (input.cursor) url.searchParams.set("cursor", input.cursor);
    const response = await read(url);
    if (!response.ok) throw new Error(`Feed returned ${response.status}`);
    const data = await response.json();
    return {
      casts: Array.isArray(data.casts) ? data.casts.slice(0, limit) : [],
      next: typeof data.next?.cursor === "string" && data.next.cursor ? { cursor: data.next.cursor } : null,
      error: null,
    };
  } catch (error) {
    console.warn("Farcaster feed provider unavailable:", error);
    return { ...empty, error: "Farcaster feed is temporarily unavailable" };
  }
}