import { describe, expect, it } from "vitest";
import { farcasterImages, farcasterPreviews, imageUrl, webUrl } from "./postPreview";
import { toBlueskyPost } from "./bluesky";

describe("post link previews", () => {
  it("keeps every Farcaster attachment even with pending metadata", () => {
    expect(farcasterImages([
      { url: "https://media.firefly.land/one.png" },
      { url: "https://media.firefly.land/two.png#media" },
      { url: "https://media.firefly.land/one.png" },
      { url: "https://example.com/no-extension", metadata: { image: { width_px: 100 } } },
      { url: "zoraCoin://0x123" },
    ])).toEqual(["https://media.firefly.land/one.png", "https://media.firefly.land/two.png#media", "https://example.com/no-extension"]);
  });
  it("shows phone photos posted as .heic attachments", () => {
    const photo = "https://res.cloudinary.com/base-app/image/upload/f_auto/v1766767848/6ca8e0a1.heic";
    expect(farcasterImages([{ url: photo }, { url: "https://example.com/article" }])).toEqual([photo]);
  });
  it("upgrades image URLs to avoid mixed content", () => {
    expect(imageUrl("http://vitalik.ca/images/icon.png")).toBe("https://vitalik.ca/images/icon.png");
  });
  it("keeps all Bluesky images with full-size and thumbnail fallbacks", () => {
    const post = toBlueskyPost({ post: {
      uri: "at://did:plc:abc/app.bsky.feed.post/123", author: { handle: "vanity.box" },
      record: { text: "Pictures", createdAt: "2026-12-12T11:00:00Z" },
      embed: { images: [
        { fullsize: "https://cdn.bsky.app/one.jpg", thumb: "https://cdn.bsky.app/one-thumb.jpg", alt: "First" },
        { thumb: "https://cdn.bsky.app/two.jpg", alt: "Second" },
      ] },
    } });
    expect(post?.images).toEqual([
      { url: "https://cdn.bsky.app/one.jpg", fallback: "https://cdn.bsky.app/one-thumb.jpg", alt: "First" },
      { url: "https://cdn.bsky.app/two.jpg", fallback: "https://cdn.bsky.app/two.jpg", alt: "Second" },
    ]);
  });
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