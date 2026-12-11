import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Loader2 } from "lucide-react";
import blueskyMark from "@/assets/bluesky-butterfly.png.asset.json";
import farcasterMark from "@/assets/farcaster-arch.png.asset.json";
import { BlueskyPostCard } from "@/components/BlueskyPostCard";
import { CastCard, useFarcasterFeed, type FarcasterFeedProps } from "@/components/FarcasterFeed";
import { FarcasterReactions, type ReactionKind } from "@/components/FarcasterReactions";
import { FarcasterReplies } from "@/components/FarcasterReplies";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useBlueskyFeed } from "@/hooks/useBlueskyFeed";
import { blueskyHandleCandidates, type BlueskyPost } from "@/lib/bluesky";
import { mergeFeeds } from "@/lib/feed";
import type { FarcasterCast } from "@/types/farcaster";

type FeedFilter = "all" | "farcaster" | "bluesky";

type FeedEntry =
  | { source: "farcaster"; key: string; time: number; cast: FarcasterCast }
  | { source: "bluesky"; key: string; time: number; post: BlueskyPost };

const FILTERS: Array<{ value: FeedFilter; label: string; icon: string | null }> = [
  { value: "all", label: "All", icon: null },
  { value: "farcaster", label: "Farcaster", icon: farcasterMark.url },
  { value: "bluesky", label: "Bluesky", icon: blueskyMark.url },
];

const timeOf = (entry: FeedEntry) => entry.time;
const toTime = (timestamp: string) => new Date(timestamp).getTime() || 0;

interface ProfileFeedProps extends FarcasterFeedProps {
  /** The profile's domain name, tried as its Bluesky handle. */
  name?: string | undefined;
  /** The Bluesky handle listed on the profile, when it has one. */
  blueskyHandle?: string | undefined;
}

/**
 * A profile's Farcaster and Bluesky posts under one "Feed" menu: All shows
 * both in date order, or one network on its own. More load as the visitor
 * scrolls. Renders nothing for profiles with no posts on either.
 */
export const ProfileFeed = ({ name, blueskyHandle, username, fid, walletAddress }: ProfileFeedProps) => {
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [commentsFor, setCommentsFor] = useState<FarcasterCast | null>(null);
  const [reactionsFor, setReactionsFor] = useState<{ cast: FarcasterCast | null; kind: ReactionKind }>({ cast: null, kind: "likes" });
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const handles = useMemo(() => blueskyHandleCandidates(name, blueskyHandle), [name, blueskyHandle]);
  const farcaster = useFarcasterFeed({ username, fid, walletAddress });
  const bluesky = useBlueskyFeed(handles);

  useEffect(() => {
    setFilter("all");
    setCommentsFor(null);
    setReactionsFor((current) => ({ ...current, cast: null }));
  }, [name]);

  const sources = useMemo(() => {
    const casts: FeedEntry[] = farcaster.casts.map((cast) => ({
      source: "farcaster",
      key: `fc:${cast.hash}`,
      time: toTime(cast.timestamp),
      cast,
    }));
    const posts: FeedEntry[] = bluesky.posts.map((post) => ({
      source: "bluesky",
      key: `bsky:${post.uri}:${post.timestamp}`,
      time: toTime(post.timestamp),
      post,
    }));
    return [
      { items: filter === "bluesky" ? [] : casts, hasMore: filter !== "bluesky" && farcaster.hasMore },
      { items: filter === "farcaster" ? [] : posts, hasMore: filter !== "farcaster" && bluesky.hasMore },
    ];
  }, [farcaster.casts, farcaster.hasMore, bluesky.posts, bluesky.hasMore, filter]);

  const merged = useMemo(() => mergeFeeds(sources, timeOf), [sources]);
  const loadNext = useCallback(() => {
    if (merged.loadFrom === 0) void farcaster.loadMore();
    else if (merged.loadFrom === 1) void bluesky.loadMore();
  }, [merged.loadFrom, farcaster.loadMore, bluesky.loadMore]);

  // Load the next page when the end of the list scrolls into view.
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || merged.loadFrom === null) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadNext();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [merged.loadFrom, loadNext]);

  const loading = farcaster.loading || bluesky.loading;
  const hasAnyPosts = farcaster.casts.length > 0 || bluesky.posts.length > 0;
  if (loading && !hasAnyPosts) {
    return (
      <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading feed…
      </div>
    );
  }
  if (!hasAnyPosts) return null;

  const current = FILTERS.find((option) => option.value === filter) ?? FILTERS[0];
  // In All, date order is only certain once both networks have answered.
  const waiting = loading && filter === "all";

  return (
    <section aria-label="Feed" className="space-y-2">
      <div className="flex justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              type="button"
              aria-label={`Feed: ${current?.label ?? "All"}. Choose which posts to show`}
              className="flex items-center gap-1.5 rounded-full border border-primary/40 bg-card px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground transition hover:text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
            >
              Feed
              <span className="text-foreground">· {current?.label ?? "All"}</span>
              <ChevronDown className="w-3.5 h-3.5 text-primary" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="center" className="z-[10000] min-w-44 rounded-xl border-primary/40 p-1">
            {FILTERS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onSelect={() => setFilter(option.value)}
                className="grid grid-cols-[1.25rem_minmax(0,1fr)_1rem] items-center gap-2 rounded-lg px-2 py-2 text-sm"
              >
                {option.icon ? (
                  <img src={option.icon} alt="" width={16} height={16} className="w-4 h-4 object-contain justify-self-center" />
                ) : (
                  <span />
                )}
                {option.label}
                {option.value === filter ? <Check className="w-4 h-4 text-primary" /> : <span />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {(!waiting ? merged.items : []).map((entry) =>
        entry.source === "farcaster" ? (
          <CastCard
            key={entry.key}
            cast={entry.cast}
            onShowComments={() => setCommentsFor(entry.cast)}
            onShowReactions={(kind) => setReactionsFor({ cast: entry.cast, kind })}
          />
        ) : (
          <BlueskyPostCard key={entry.key} post={entry.post} />
        ),
      )}

      {waiting || merged.loadFrom !== null ? (
        <div ref={sentinelRef} className="flex items-center justify-center py-4">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : merged.items.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          No {current?.label ?? ""} posts for this profile
        </p>
      ) : (
        <p className="py-3 text-center text-xs text-muted-foreground">End of feed</p>
      )}

      <FarcasterReplies cast={commentsFor} onClose={() => setCommentsFor(null)} />
      <FarcasterReactions
        cast={reactionsFor.cast}
        kind={reactionsFor.kind}
        onClose={() => setReactionsFor((current) => ({ ...current, cast: null }))}
      />
    </section>
  );
};
