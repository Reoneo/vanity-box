import { describe, expect, it } from "vitest";
import { blueskyHandleCandidates, toBlueskyPost } from "./bluesky";
import { mergeFeeds } from "./feed";

const time = (item: { t: number }) => item.t;

describe("mergeFeeds", () => {
  it("combines both feeds in date order, newest first", () => {
    const merged = mergeFeeds(
      [
        { items: [{ t: 9 }, { t: 5 }, { t: 1 }], hasMore: false },
        { items: [{ t: 8 }, { t: 6 }, { t: 2 }], hasMore: false },
      ],
      time,
    );
    expect(merged.items.map(time)).toEqual([9, 8, 6, 5, 2, 1]);
    expect(merged.loadFrom).toBeNull();
  });

  it("holds back posts older than a feed that still has more to load", () => {
    const merged = mergeFeeds(
      [
        { items: [{ t: 9 }, { t: 5 }, { t: 1 }], hasMore: false },
        { items: [{ t: 8 }, { t: 6 }], hasMore: true },
      ],
      time,
    );
    expect(merged.items.map(time)).toEqual([9, 8, 6]);
    expect(merged.loadFrom).toBe(1);
  });

  it("loads next from the feed whose loaded posts end soonest", () => {
    const merged = mergeFeeds(
      [
        { items: [{ t: 9 }, { t: 7 }], hasMore: true },
        { items: [{ t: 8 }, { t: 3 }], hasMore: true },
      ],
      time,
    );
    expect(merged.items.map(time)).toEqual([9, 8, 7]);
    expect(merged.loadFrom).toBe(0);
  });
});

describe("blueskyHandleCandidates", () => {
  it("tries the domain name first, then the handle listed on the profile", () => {
    expect(blueskyHandleCandidates("Smith.box", "@smith.bsky.social")).toEqual(["smith.box", "smith.bsky.social"]);
  });

  it("adds the vanity.box handle for .vanity names", () => {
    expect(blueskyHandleCandidates("mrs.vanity", null)).toEqual(["mrs.vanity", "mrs.vanity.box"]);
  });

  it("skips wallet addresses", () => {
    expect(blueskyHandleCandidates("0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045")).toEqual([]);
  });
});

describe("toBlueskyPost", () => {
  const entry = {
    post: {
      uri: "at://did:plc:abc/app.bsky.feed.post/3kxyz",
      author: { did: "did:plc:abc", handle: "jay.bsky.team", displayName: "Jay" },
      record: { text: "hello", createdAt: "2026-12-01T10:00:00.000Z" },
      likeCount: 4,
    },
  };

  it("links to the post on Bluesky", () => {
    expect(toBlueskyPost(entry)?.url).toBe("https://bsky.app/profile/jay.bsky.team/post/3kxyz");
  });

  it("dates a repost by when the profile reposted it", () => {
    const repost = {
      ...entry,
      reason: { $type: "app.bsky.feed.defs#reasonRepost", indexedAt: "2026-12-04T15:00:00.000Z" },
    };
    const post = toBlueskyPost(repost);
    expect(post?.reposted).toBe(true);
    expect(post?.timestamp).toBe("2026-12-04T15:00:00.000Z");
  });
});
