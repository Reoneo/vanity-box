import { describe, expect, it } from "vitest";
import { farcasterPreviews, webUrl } from "./postPreview";
import { toBlueskyPost } from "./bluesky";

describe("post link previews", () => {
  it("reads Farcaster's HTML preview image rather than treating the page URL as an image", () => {
    expect(farcasterPreviews([{ url: "https://example.com/story", metadata: { html: {
      ogTitle: "A story", ogDescription: "Details", ogImage: [{ url: "https://example.com/cover.jpg" }],
    } } }])).toEqual([{ url: "https://example.com/story", image: "https://example.com/cover.jpg", title: "A story", description: "Details" }]);
  });
  it("keeps a clickable preview when no picture is supplied and deduplicates links", () => {
    const embed = { url: "https://example.com/", metadata: { html: { ogTitle: "Story" } } };
    expect(farcasterPreviews([embed, embed])).toEqual([{ url: "https://example.com/", image: null, title: "Story", description: "" }]);
  });
  it("rejects non-web links and images", () => {
    expect(webUrl("javascript:alert(1)")).toBeNull();
    expect(farcasterPreviews([{ url: "https://example.com", metadata: { html: { ogImage: "data:image/png;base64,abc" } } }])[0]?.image).toBeNull();
  });
  for (const nested of [false, true]) {
    it(`reads Bluesky external link images ${nested ? "inside a quoted post" : "directly"}`, () => {
      const external = { external: { uri: "https://example.com/story", thumb: "https://example.com/cover.jpg", title: "A story", description: "Details" } };
      const post = toBlueskyPost({ post: {
        uri: "at://did:plc:abc/app.bsky.feed.post/123", author: { handle: "jay.bsky.team" },
        record: { text: "Read this", createdAt: "2026-12-11T07:00:00Z" },
        embed: nested ? { media: external } : external,
      } });
      expect(post?.preview).toEqual({ url: "https://example.com/story", image: "https://example.com/cover.jpg", title: "A story", description: "Details" });
      expect(post?.image).toBeNull();
    });
  }
});