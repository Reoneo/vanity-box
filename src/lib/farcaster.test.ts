import { describe, expect, it } from "vitest";
import { farcasterProfileTarget, threadReplies } from "./farcaster";
import type { FarcasterCast, FarcasterUser } from "@/types/farcaster";

const user = (extra: Partial<FarcasterUser>): FarcasterUser => ({ fid: 1, username: "dwr", display_name: "Dan", pfp_url: "", ...extra });
const WALLET = "0xD7029BDEa1c17493893AAfE29AAD69EF892B8ff2";

describe("farcasterProfileTarget", () => {
  it("opens the .eth name when the username is one", () => {
    expect(farcasterProfileTarget(user({ username: "Vitalik.eth", custody_address: WALLET }))).toBe("vitalik.eth");
  });
  it("opens the verified wallet for plain usernames", () => {
    expect(farcasterProfileTarget(user({ verified_addresses: { eth_addresses: [WALLET] } }))).toBe(WALLET.toLowerCase());
  });
  it("has no profile to open without a name or wallet", () => {
    expect(farcasterProfileTarget(user({}))).toBeNull();
  });
});

const cast = (hash: string, username: string, replies: FarcasterCast[] = []): FarcasterCast => ({
  hash,
  thread_hash: "t",
  parent_hash: null,
  parent_author: null,
  author: user({ username }),
  text: hash,
  timestamp: "",
  embeds: [],
  reactions: { likes_count: 0, recasts_count: 0 },
  replies: { count: replies.length },
  channel: null,
  mentioned_profiles: [],
  ...(replies.length ? { direct_replies: replies } : {}),
});

describe("threadReplies", () => {
  it("lists replies in reading order and names who a nested reply answers", () => {
    const comment = cast("c", "ann", [cast("r1", "bob", [cast("r1a", "cy")]), cast("r2", "dee")]);
    expect(threadReplies(comment).map((r) => [r.cast.hash, r.replyingTo?.username ?? null])).toEqual([
      ["r1", null],
      ["r1a", "bob"],
      ["r2", null],
    ]);
  });
  it("is empty for a comment nobody answered", () => {
    expect(threadReplies(cast("c", "ann"))).toEqual([]);
  });
});
