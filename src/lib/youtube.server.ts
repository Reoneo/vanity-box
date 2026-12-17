import { parseYoutubeFeed, youtubeChannelRef, type YoutubeUploads } from "./youtube";

const HEADERS = {
  "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
  "accept-language": "en",
  // Without these YouTube answers some regions with its cookie notice instead of the channel.
  cookie: "SOCS=CAI; CONSENT=YES+1",
};
const UNAVAILABLE = "YouTube videos are temporarily unavailable";
const EMPTY: YoutubeUploads = { channel: null, videos: [], error: null };

const get = (url: string) => fetch(url, { headers: HEADERS, redirect: "follow", signal: AbortSignal.timeout(12_000) });

/**
 * Channel ID named on a channel page. The page is large, so it is read piece
 * by piece and dropped as soon as the ID appears. Null when there is no such
 * channel; throws when YouTube did not answer properly.
 */
async function channelIdFromPage(page: string): Promise<string | null> {
  const response = await get(`https://www.youtube.com/${page}`);
  if (response.status === 404) return null;
  if (!response.ok || !response.body) throw new Error(`YouTube channel page answered ${response.status}`);
  const pattern = /(?:channel_id=|"externalId":"|youtube\.com\/channel\/)(UC[\w-]{22})/;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let tail = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const text = tail + decoder.decode(value, { stream: true });
      const id = pattern.exec(text)?.[1];
      if (id) return id;
      tail = text.slice(-80);
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
  throw new Error("YouTube channel page named no channel");
}

/** The channel's feed; YouTube's two addresses for it fail independently, so both are tried, twice. */
async function feedXml(channelId: string): Promise<string | null> {
  const urls = [
    `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`,
    `https://www.youtube.com/feeds/videos.xml?playlist_id=UU${channelId.slice(2)}`,
  ];
  let missing = 0;
  for (const url of [...urls, ...urls]) {
    try {
      const response = await get(url);
      if (response.ok) {
        const xml = await response.text();
        if (xml.includes("<feed")) return xml;
      } else if (response.status === 404) missing += 1;
    } catch {
      // try the next address
    }
  }
  if (missing === urls.length * 2) return null;
  throw new Error("YouTube feed did not answer");
}

/** Latest uploads of the channel a profile's YouTube record points at. */
export async function fetchYoutubeUploads(record: string): Promise<YoutubeUploads> {
  const ref = youtubeChannelRef(record);
  if (!ref) return EMPTY;
  try {
    const channelId = "id" in ref ? ref.id : await channelIdFromPage(ref.page);
    if (!channelId) return EMPTY;
    const xml = await feedXml(channelId);
    if (!xml) return EMPTY;
    const { channel, videos } = parseYoutubeFeed(xml);
    return {
      channel: channel ?? { id: channelId, title: "", url: `https://www.youtube.com/channel/${channelId}` },
      videos,
      error: null,
    };
  } catch (error) {
    console.warn("YouTube uploads unavailable:", error);
    return { ...EMPTY, error: UNAVAILABLE };
  }
}
