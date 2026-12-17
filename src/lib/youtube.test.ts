import { afterEach, describe, expect, it, vi } from "vitest";
import { parseYoutubeFeed, youtubeChannelRef } from "./youtube";
import { fetchYoutubeUploads } from "./youtube.server";

const ID = "UCqpuCNUGxha-GGagYQFMFZA";
const FEED = `<?xml version="1.0"?><feed><link rel="self" href="http://www.youtube.com/feeds/videos.xml?channel_id=${ID}"/>
<title>REON</title>
<entry><yt:videoId>olderVideo1</yt:videoId><title>Older</title><published>2019-01-01T00:00:00+00:00</published></entry>
<entry><yt:videoId>1hlBsiQbmAk</yt:videoId><title>Kali &amp; Termux</title><published>2020-02-10T17:23:03+00:00</published>
<media:group><media:description>Line 1
kex &amp;amp; done</media:description><media:community><media:statistics views="6345"/></media:community></media:group></entry></feed>`;
afterEach(() => vi.restoreAllMocks());

describe("YouTube record on a profile", () => {
  it("reads the mobile channel address the owner saved", () => {
    expect(youtubeChannelRef("https://m.youtube.com/@Finesser-eth")).toEqual({ page: "@Finesser-eth" });
  });
  it("reads handles, channel IDs and older channel addresses", () => {
    expect(youtubeChannelRef("@Finesser-eth")).toEqual({ page: "@Finesser-eth" });
    expect(youtubeChannelRef("Finesser-eth")).toEqual({ page: "@Finesser-eth" });
    expect(youtubeChannelRef(`youtube.com/channel/${ID}/videos`)).toEqual({ id: ID });
    expect(youtubeChannelRef(ID)).toEqual({ id: ID });
    expect(youtubeChannelRef("https://www.youtube.com/c/Some.Name")).toEqual({ page: "c/Some.Name" });
  });
  it("rejects other sites and links that are not a channel", () => {
    expect(youtubeChannelRef("https://evil.example/@Finesser-eth")).toBeNull();
    expect(youtubeChannelRef("https://www.youtube.com/watch?v=1hlBsiQbmAk")).toBeNull();
    expect(youtubeChannelRef("../feeds?x=1")).toBeNull();
    expect(youtubeChannelRef("")).toBeNull();
  });
});

describe("YouTube uploads", () => {
  it("lists a channel's videos newest first with their details", () => {
    const { channel, videos } = parseYoutubeFeed(FEED);
    expect(channel).toEqual({ id: ID, title: "REON", url: `https://www.youtube.com/channel/${ID}` });
    expect(videos.map((video) => video.id)).toEqual(["1hlBsiQbmAk", "olderVideo1"]);
    expect(videos[0]).toMatchObject({ title: "Kali & Termux", description: "Line 1\nkex &amp; done", views: 6345, url: "https://www.youtube.com/watch?v=1hlBsiQbmAk" });
  });
  it("finds the channel behind a handle, then reads its uploads", async () => {
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response(`<html>${"x".repeat(500)}"externalId":"${ID}"</html>`))
      .mockResolvedValueOnce(new Response(FEED));
    const result = await fetchYoutubeUploads("https://m.youtube.com/@Finesser-eth");
    expect(String(fetch.mock.calls[0]?.[0])).toBe("https://www.youtube.com/@Finesser-eth");
    expect(String(fetch.mock.calls[1]?.[0])).toContain(`channel_id=${ID}`);
    expect(result.error).toBeNull();
    expect(result.videos).toHaveLength(2);
  });
  it("falls back to the channel's uploads list when the first feed address fails", async () => {
    const fetch = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(new Response("", { status: 500 }))
      .mockResolvedValueOnce(new Response(FEED));
    const result = await fetchYoutubeUploads(ID);
    expect(String(fetch.mock.calls[1]?.[0])).toContain(`playlist_id=UU${ID.slice(2)}`);
    expect(result.videos).toHaveLength(2);
  });
  it("gives an empty list for a channel that does not exist and never calls out for a non-channel record", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 404 }));
    expect(await fetchYoutubeUploads("@nobody-here")).toEqual({ channel: null, videos: [], error: null });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(await fetchYoutubeUploads("https://evil.example/x")).toEqual({ channel: null, videos: [], error: null });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("reports a failure apart from a channel with no videos", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("", { status: 429 }));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect((await fetchYoutubeUploads(ID)).error).toBe("YouTube videos are temporarily unavailable");
  });
});
