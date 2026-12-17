import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getYoutubeUploads } from "@/lib/youtube.functions";
import { youtubeChannelRef, type YoutubeChannel, type YoutubeVideo } from "@/lib/youtube";

/** Latest uploads of the YouTube channel a profile lists, newest first. */
export function useYoutubeFeed(record: string | undefined) {
  const fetchUploads = useServerFn(getYoutubeUploads);
  const [videos, setVideos] = useState<YoutubeVideo[]>([]);
  const [channel, setChannel] = useState<YoutubeChannel | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setVideos([]);
    setChannel(null);
    if (!record || !youtubeChannelRef(record)) {
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      // A second try covers a single failed answer from YouTube.
      for (let attempt = 0; attempt < 2 && !cancelled; attempt += 1) {
        try {
          const result = await fetchUploads({ data: { channel: record } });
          if (cancelled) return;
          if (!result.error) {
            setVideos(result.videos);
            setChannel(result.channel);
            break;
          }
        } catch (err) {
          if (!cancelled) console.warn("YouTube uploads unavailable:", err);
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [record, fetchUploads]);

  return { videos, channel, loading };
}
