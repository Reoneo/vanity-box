import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink, Heart, Loader2, MessageCircle, Repeat2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { CastText, FarcasterReplies } from "@/components/FarcasterReplies";
import type { FarcasterCast, FarcasterFeedResponse } from "@/types/farcaster";

interface FarcasterFeedProps {
  username?: string | undefined;
  fid?: number | undefined;
  walletAddress?: string | undefined;
}

const PAGE_SIZE = 25;

async function fetchCasts(body: Record<string, unknown>, signal: AbortSignal): Promise<FarcasterFeedResponse> {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/get-farcaster-casts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify(body),
    signal,
  });
  const data: any = await response.json();
  if (!response.ok || data?.error) throw new Error(data?.error || "Farcaster feed unavailable");
  return { casts: Array.isArray(data.casts) ? data.casts : [], next: data.next ?? null };
}

function CastCard({ cast, onShowComments }: { cast: FarcasterCast; onShowComments: () => void }) {
  const embeds = Array.isArray(cast.embeds) ? cast.embeds : [];
  const isImage = (e: FarcasterCast["embeds"][number]) =>
    e?.metadata?.content_type?.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(e?.url || "");
  const image = embeds.find(isImage);
  return (
    <article className="rounded-2xl border border-[#D4AF37]/30 bg-card p-3 text-left">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <img
          src={cast.author.pfp_url}
          alt=""
          loading="lazy"
          className="w-8 h-8 rounded-full object-cover bg-muted border border-[#D4AF37]/30"
        />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground truncate">{cast.author.display_name}</div>
          <div className="text-xs text-muted-foreground truncate">
            @{cast.author.username} · {formatDistanceToNow(new Date(cast.timestamp), { addSuffix: true })}
            {cast.channel ? ` · /${cast.channel.id}` : ""}
          </div>
        </div>
        <a
          href={`https://farcaster.xyz/${cast.author.username}/${cast.hash.slice(0, 10)}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on Farcaster"
          className="w-8 h-8 flex items-center justify-center rounded-full text-muted-foreground hover:text-[#D4AF37]"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      {cast.text && (
        <p className="mt-2 text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed">
          <CastText text={cast.text} />
        </p>
      )}

      {image && (
        <img
          src={image.url}
          alt="Cast media"
          loading="lazy"
          className="mt-2 w-full max-h-80 object-cover rounded-xl border border-[#D4AF37]/20 bg-muted"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}

      <div className="mt-2 flex items-center gap-5 text-xs text-muted-foreground tabular-nums">
        <button
          type="button"
          onClick={onShowComments}
          aria-label={`View ${cast.replies?.count ?? 0} comments`}
          className="-my-1.5 -ml-2 flex items-center gap-1 rounded-full px-2 py-1.5 transition hover:bg-primary/10 hover:text-primary"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          {cast.replies?.count ?? 0}
        </button>
        <span className="flex items-center gap-1">
          <Repeat2 className="w-3.5 h-3.5" />
          {cast.reactions?.recasts_count ?? 0}
        </span>
        <span className="flex items-center gap-1">
          <Heart className="w-3.5 h-3.5" />
          {cast.reactions?.likes_count ?? 0}
        </span>
      </div>
    </article>
  );
}

/**
 * A profile's Farcaster posts, newest first. More load as the visitor scrolls
 * to the end, until the whole feed has been shown. Renders nothing for
 * profiles with no Farcaster posts.
 */
export const FarcasterFeed = ({ username, fid, walletAddress }: FarcasterFeedProps) => {
  const [casts, setCasts] = useState<FarcasterCast[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [resolvedFid, setResolvedFid] = useState<number | null>(null);
  const [commentsFor, setCommentsFor] = useState<FarcasterCast | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setCasts([]);
    setCursor(null);
    setResolvedFid(null);
    setCommentsFor(null);
    if (!username && !fid && !walletAddress) return undefined;
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    fetchCasts(
      { ...(username ? { username } : {}), ...(fid ? { fid } : {}), ...(walletAddress ? { walletAddress } : {}), limit: PAGE_SIZE },
      controller.signal,
    )
      .then((data) => {
        if (controller.signal.aborted) return;
        setCasts(data.casts);
        setCursor(data.next?.cursor ?? null);
        setResolvedFid(data.casts[0]?.author?.fid ?? null);
      })
      .catch((err) => {
        if (!controller.signal.aborted) console.warn("Farcaster feed unavailable:", err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [username, fid, walletAddress]);

  const loadMore = useCallback(async () => {
    const signal = abortRef.current?.signal;
    if (!cursor || !resolvedFid || loadingMore || !signal || signal.aborted) return;
    setLoadingMore(true);
    try {
      const data = await fetchCasts({ fid: resolvedFid, limit: PAGE_SIZE, cursor }, signal);
      if (signal.aborted) return;
      setCasts((prev) => {
        const seen = new Set(prev.map((c) => c.hash));
        return [...prev, ...data.casts.filter((c) => !seen.has(c.hash))];
      });
      setCursor(data.casts.length > 0 ? (data.next?.cursor ?? null) : null);
    } catch (err) {
      if (!signal.aborted) {
        console.warn("Could not load more Farcaster posts:", err);
        setCursor(null);
      }
    } finally {
      if (!signal.aborted) setLoadingMore(false);
    }
  }, [cursor, resolvedFid, loadingMore]);

  // Load the next page when the end of the list scrolls into view.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || !cursor) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void loadMore();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [cursor, loadMore]);

  if (loading && (username || fid)) {
    return (
      <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" /> Loading Farcaster feed…
      </div>
    );
  }
  if (casts.length === 0) return null;

  return (
    <section aria-label="Farcaster feed" className="space-y-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground text-center">
        Farcaster feed
      </h3>
      {casts.map((cast) => (
        <CastCard key={cast.hash} cast={cast} onShowComments={() => setCommentsFor(cast)} />
      ))}
      {cursor ? (
        <div ref={sentinelRef} className="flex items-center justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
        </div>
      ) : (
        <p className="py-3 text-center text-xs text-muted-foreground">End of feed</p>
      )}
      <FarcasterReplies cast={commentsFor} onClose={() => setCommentsFor(null)} />
    </section>
  );
};
