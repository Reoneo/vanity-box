import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, ChevronDown, ListFilter, Loader2 } from "lucide-react";
import blueskyMark from "@/assets/bluesky-butterfly.png.asset.json";
import farcasterMark from "@/assets/farcaster-arch.png.asset.json";
import { BlueskyPostCard } from "@/components/BlueskyPostCard";
import { CastCard, useFarcasterFeed, type FarcasterFeedProps } from "@/components/FarcasterFeed";
import { FarcasterReactions, type ReactionKind } from "@/components/FarcasterReactions";
import { FarcasterReplies } from "@/components/FarcasterReplies";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { YoutubeMark, YoutubeVideoCard } from "@/components/YoutubeVideoCard";
import { useBlueskyFeed } from "@/hooks/useBlueskyFeed";
import { useYoutubeFeed } from "@/hooks/useYoutubeFeed";
import { blueskyHandleCandidates, type BlueskyPost } from "@/lib/bluesky";
import { mergeFeeds } from "@/lib/feed";
import type { YoutubeVideo } from "@/lib/youtube";
import type { FarcasterCast } from "@/types/farcaster";

type FeedFilter = "all" | "farcaster" | "bluesky" | "youtube";

type FeedEntry =
  | { source: "farcaster"; key: string; time: number; cast: FarcasterCast }
  | { source: "bluesky"; key: string; time: number; post: BlueskyPost }
  | { source: "youtube"; key: string; time: number; video: YoutubeVideo };

const markImage = (url: string) => (
  <img src={url} alt="" width={16} height={16} className="w-4 h-4 object-contain justify-self-center" />
);

const FILTERS: Array<{ value: FeedFilter; label: string; noun: string; icon: ReactNode }> = [
  { value: "all", label: "All", noun: "posts", icon: <ListFilter className="h-4 w-4 justify-self-center text-primary" /> },
  { value: "farcaster", label: "Farcaster", noun: "Farcaster posts", icon: markImage(farcasterMark.url) },
  { value: "bluesky", label: "Bluesky", noun: "Bluesky posts", icon: markImage(blueskyMark.url) },
  { value: "youtube", label: "YouTube", noun: "YouTube videos", icon: <YoutubeMark className="w-4 h-auto justify-self-center" /> },
];

const timeOf = (entry: FeedEntry) => entry.time;
const toTime = (timestamp: string) => new Date(timestamp).getTime() || 0;

interface ProfileFeedProps extends FarcasterFeedProps {
  /** The profile's domain name, tried as its Bluesky handle. */
  name?: string | undefined;
  /** The Bluesky handle listed on the profile, when it has one. */
  blueskyHandle?: string | undefined;
  /** The profile's YouTube record: a channel address or handle. */
  youtubeChannel?: string | undefined;
}

/**
 * A profile's Farcaster and Bluesky posts and YouTube uploads under one "Feed"
 * menu: All shows them together in date order, or one network on its own. More
 * load as the visitor scrolls. Renders nothing for profiles with none of them.
 */
export const ProfileFeed = ({ name, blueskyHandle, youtubeChannel, username, fid, walletAddress }: ProfileFeedProps) => {
  const [filter, setFilter] = useState<FeedFilter>("all");
  const [commentsFor, setCommentsFor] = useState<FarcasterCast | null>(null);
  const [reactionsFor, setReactionsFor] = useState<{ cast: FarcasterCast | null; kind: ReactionKind }>({ cast: null, kind: "likes" });
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const handles = useMemo(() => blueskyHandleCandidates(name, blueskyHandle), [name, blueskyHandle]);
  const farcaster = useFarcasterFeed({ username, fid, walletAddress });
  const bluesky = useBlueskyFeed(handles);
  const youtube = useYoutubeFeed(youtubeChannel);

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
    const videos: FeedEntry[] = youtube.videos.map((video) => ({
      source: "youtube",
      key: `yt:${video.id}`,
      time: toTime(video.published),
      video,
    }));
    const shows = (source: FeedFilter) => filter === "all" || filter === source;
    return [
      { items: shows("farcaster") ? casts : [], hasMore: shows("farcaster") && farcaster.hasMore },
      { items: shows("bluesky") ? posts : [], hasMore: shows("bluesky") && bluesky.hasMore },
      // YouTube's channel feed holds the latest uploads only: nothing further to load.
      { items: shows("youtube") ? videos : [], hasMore: false },
    ];
  }, [farcaster.casts, farcaster.hasMore, bluesky.posts, bluesky.hasMore, youtube.videos, filter]);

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

  const loading = farcaster.loading || bluesky.loading || youtube.loading;
  const hasAnyPosts = farcaster.casts.length > 0 || bluesky.posts.length > 0 || youtube.videos.length > 0;
  if (loading && !hasAnyPosts) {
    return (
      <div className="feed-state" role="status">
        <Loader2 className="w-4 h-4 animate-spin text-primary" /> Loading feed…
      </div>
    );
  }
  if (!hasAnyPosts) return null;

  const current = FILTERS.find((option) => option.value === filter) ?? FILTERS[0];
  // In All, date order is only certain once every network has answered; one
  // network on its own waits only for itself.
  const waiting =
    filter === "all" ? loading : filter === "youtube" ? youtube.loading : filter === "bluesky" ? bluesky.loading : farcaster.loading;

  return (
    <section aria-label="Feed" className="feed-shell">
      <div className="feed-toolbar">
        <div className="min-w-0">
          <h2 className="feed-title">Feed</h2>
          <p className="feed-subtitle">
            {waiting ? "Loading the latest posts…" : `${merged.items.length}${merged.loadFrom !== null ? "+" : ""} ${current?.noun ?? "posts"}`}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              type="button"
              aria-label={`Feed: ${current?.label ?? "All"}. Choose which posts to show`}
              className="feed-filter h-[34px] gap-[7px] rounded-full px-3 text-xs font-semibold hover:bg-primary/10 hover:text-foreground outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
            >
              {filter === "all" ? <ListFilter className="h-3.5 w-3.5 text-primary" /> : current?.icon}
              {current?.label ?? "All"}
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[10000] min-w-44 rounded-2xl border-border/20 p-1.5 shadow-lg">
            {FILTERS.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onSelect={() => setFilter(option.value)}
                className="grid grid-cols-[1.25rem_minmax(0,1fr)_1rem] items-center gap-2 rounded-xl px-2.5 py-2 text-sm"
              >
                {option.icon}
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
        ) : entry.source === "bluesky" ? (
          <BlueskyPostCard key={entry.key} post={entry.post} />
        ) : (
          <YoutubeVideoCard key={entry.key} video={entry.video} channel={youtube.channel} />
        ),
      )}

      {waiting || merged.loadFrom !== null ? (
        <div ref={sentinelRef} className="feed-state">
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        </div>
      ) : merged.items.length === 0 ? (
        <p className="feed-state">
          No {current?.noun ?? "posts"} for this profile
        </p>
      ) : (
        <p className="feed-end"><span>You’re all caught up</span></p>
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
