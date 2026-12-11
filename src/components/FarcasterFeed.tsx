import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import farcasterMark from "@/assets/farcaster-arch.png.asset.json";
import type { ReactionKind } from "@/components/FarcasterReactions";
import { CastText } from "@/components/FarcasterReplies";
import type { FarcasterCast, FarcasterFeedResponse } from "@/types/farcaster";
import { PostLinkPreview } from "@/components/PostLinkPreview";
import { farcasterPreviews } from "@/lib/postPreview";

export interface FarcasterFeedProps {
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

const COUNT_BUTTON =
  "-my-1.5 flex items-center gap-1 rounded-full px-2 py-1.5 transition hover:bg-primary/10 hover:text-primary outline-hidden focus-visible:ring-2 focus-visible:ring-primary";

export function CastCard({
  cast,
  onShowComments,
  onShowReactions,
}: {
  cast: FarcasterCast;
  onShowComments: () => void;
  onShowReactions: (kind: ReactionKind) => void;
}) {
  const embeds = Array.isArray(cast.embeds) ? cast.embeds : [];
  const isImage = (e: FarcasterCast["embeds"][number]) =>
    e?.metadata?.content_type?.startsWith("image/") || /\.(jpg|jpeg|png|gif|webp)(\?|$)/i.test(e?.url || "");
  const image = embeds.find(isImage);
  const previews = farcasterPreviews(embeds);
  return (
    <article className="rounded-2xl border border-primary/30 bg-card p-3 text-left">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        <img
          src={cast.author.pfp_url}
          alt=""
          loading="lazy"
          className="w-8 h-8 rounded-full object-cover bg-muted border border-primary/30"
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
          className="w-8 h-8 flex items-center justify-center rounded-full transition hover:bg-primary/10"
        >
          <img src={farcasterMark.url} alt="" width={16} height={16} className="w-4 h-4 object-contain" />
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
          className="mt-2 w-full max-h-80 object-cover rounded-xl border border-primary/20 bg-muted"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}

      {previews.map((preview) => <PostLinkPreview key={preview.url} preview={preview} />)}

      <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
        <Button variant="ghost"
          type="button"
          onClick={onShowComments}
          aria-label={`View ${cast.replies?.count ?? 0} comments`}
          className={`-ml-2 ${COUNT_BUTTON}`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          {cast.replies?.count ?? 0}
        </Button>
        <Button variant="ghost"
          type="button"
          onClick={() => onShowReactions("recasts")}
          aria-label={`View ${cast.reactions?.recasts_count ?? 0} reposts`}
          className={COUNT_BUTTON}
        >
          <Repeat2 className="w-3.5 h-3.5" />
          {cast.reactions?.recasts_count ?? 0}
        </Button>
        <Button variant="ghost"
          type="button"
          onClick={() => onShowReactions("likes")}
          aria-label={`View ${cast.reactions?.likes_count ?? 0} likes`}
          className={COUNT_BUTTON}
        >
          <Heart className="w-3.5 h-3.5" />
          {cast.reactions?.likes_count ?? 0}
        </Button>
      </div>
    </article>
  );
}

/**
 * A profile's Farcaster posts, newest first, loaded a page at a time until
 * the whole feed has been fetched.
 */
export function useFarcasterFeed({ username, fid, walletAddress }: FarcasterFeedProps) {
  const [casts, setCasts] = useState<FarcasterCast[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [resolvedFid, setResolvedFid] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setCasts([]);
    setCursor(null);
    setResolvedFid(null);
    if (!username && !fid && !walletAddress) {
      setLoading(false);
      return undefined;
    }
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

  return { casts, hasMore: Boolean(cursor && resolvedFid), loading, loadingMore, loadMore };
}
