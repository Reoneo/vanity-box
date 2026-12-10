import { Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Heart, Loader2, MessageCircle, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { farcasterProfileTarget } from "@/lib/farcaster";
import { getFarcasterReplies } from "@/lib/farcaster.functions";
import type { FarcasterCast, FarcasterUser } from "@/types/farcaster";

const URL_PATTERN = /(https?:\/\/[^\s]+)/g;

export function CastText({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_PATTERN).map((part, i) =>
        /^https?:\/\//.test(part) ? (
          <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline break-all">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** "now", "5m", "3h", "2d", then a short date. */
export function shortTime(timestamp: string, now = Date.now()): string {
  const then = new Date(timestamp).getTime();
  if (Number.isNaN(then)) return "";
  const minutes = Math.max(0, Math.floor((now - then) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / (60 * 24))}d`;
  return new Date(then).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const nameOf = (user: FarcasterUser) => user.display_name || user.username;

/**
 * Opens the person's vanity.box profile when they have a .eth name or a
 * wallet, otherwise their Farcaster page.
 */
function ProfileLink({
  user,
  onOpen,
  className,
  decorative = false,
  children,
}: {
  user: FarcasterUser;
  onOpen: () => void;
  className: string;
  decorative?: boolean;
  children: ReactNode;
}) {
  const target = farcasterProfileTarget(user);
  const hidden = decorative ? ({ "aria-hidden": true, tabIndex: -1 } as const) : {};
  if (target) {
    return (
      <Link
        to="/$username"
        params={{ username: target }}
        onClick={onOpen}
        {...(decorative ? hidden : { "aria-label": `View ${nameOf(user)}'s profile` })}
        className={className}
      >
        {children}
      </Link>
    );
  }
  return (
    <a
      href={`https://farcaster.xyz/${user.username}`}
      target="_blank"
      rel="noopener noreferrer"
      {...(decorative ? hidden : { "aria-label": `View ${nameOf(user)} on Farcaster` })}
      className={className}
    >
      {children}
    </a>
  );
}

function Avatar({ user, size }: { user: FarcasterUser; size: string }) {
  return (
    <img
      src={user.pfp_url}
      alt=""
      loading="lazy"
      className={`${size} shrink-0 rounded-full bg-muted object-cover ring-1 ring-border transition group-hover:ring-primary`}
    />
  );
}

const FOCUS = "outline-hidden focus-visible:ring-2 focus-visible:ring-primary";

/** One post or comment: picture on the left, name line, text and counts on the right. */
function Entry({ cast, onOpen, lead = false }: { cast: FarcasterCast; onOpen: () => void; lead?: boolean }) {
  const time = shortTime(cast.timestamp);
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
      <ProfileLink user={cast.author} onOpen={onOpen} decorative className={`group self-start rounded-full ${FOCUS}`}>
        <Avatar user={cast.author} size={lead ? "h-11 w-11" : "h-9 w-9"} />
      </ProfileLink>
      <div className="min-w-0">
        <ProfileLink
          user={cast.author}
          onOpen={onOpen}
          className={`group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-md ${FOCUS}`}
        >
          <span className="flex min-w-0 items-baseline gap-1.5">
            <span className="truncate text-sm font-semibold text-foreground group-hover:text-primary">{nameOf(cast.author)}</span>
            <span className="shrink truncate text-xs text-muted-foreground">@{cast.author.username}</span>
            {time && <span className="shrink-0 text-xs text-muted-foreground">· {time}</span>}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5 group-hover:text-primary" />
        </ProfileLink>
        {cast.text && (
          <p className={`mt-1 whitespace-pre-wrap break-words leading-relaxed text-foreground ${lead ? "text-[0.95rem]" : "text-sm"}`}>
            <CastText text={cast.text} />
          </p>
        )}
        {!lead && (
          <div className="mt-2 flex items-center gap-4 text-xs tabular-nums text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5" />
              {cast.reactions?.likes_count ?? 0}
            </span>
            <span className="flex items-center gap-1.5">
              <MessageCircle className="h-3.5 w-3.5" />
              {cast.replies?.count ?? 0}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function LoadingRows() {
  return (
    <div role="status" aria-label="Loading comments" className="space-y-5 px-5 py-5">
      {[0, 1, 2].map((row) => (
        <div key={row} className="grid animate-pulse grid-cols-[auto_minmax(0,1fr)] gap-3">
          <div className="h-9 w-9 rounded-full bg-muted" />
          <div className="space-y-2 pt-1">
            <div className="h-3 w-1/3 rounded-full bg-muted" />
            <div className="h-3 w-5/6 rounded-full bg-muted" />
            <div className="h-3 w-2/3 rounded-full bg-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Pop-up with the comments on one Farcaster post; each commenter opens their profile. */
export function FarcasterReplies({ cast, onClose }: { cast: FarcasterCast | null; onClose: () => void }) {
  const fetchReplies = useServerFn(getFarcasterReplies);
  const hash = cast?.hash ?? "";
  const replies = useInfiniteQuery({
    queryKey: ["farcaster-replies", hash],
    enabled: Boolean(hash),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchReplies({ data: { hash, ...(pageParam ? { cursor: pageParam } : {}) } }),
    getNextPageParam: (last) => (last.casts.length > 0 ? last.cursor : null),
    staleTime: 60_000,
  });
  const seen = new Set<string>();
  const comments = (replies.data?.pages ?? [])
    .flatMap((page) => page.casts)
    .filter((c) => (seen.has(c.hash) ? false : (seen.add(c.hash), true)));
  const failed = replies.isError || Boolean(replies.data?.pages[0]?.error);
  const total = cast?.replies?.count ?? 0;

  return (
    <Dialog open={Boolean(cast)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid max-h-[84dvh] w-[calc(100vw-1.5rem)] max-w-lg grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-3xl border-border/60 bg-background p-0 shadow-2xl sm:rounded-3xl [&>button:last-child]:hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 pb-3 pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <DialogTitle className="text-lg font-semibold tracking-tight">Comments</DialogTitle>
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">{total}</span>
            <DialogDescription className="sr-only">Comments on this post. Choose a name to view that person's profile.</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label="Close comments"
              className="h-9 w-9 rounded-full bg-muted/70 text-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>

        <div className="overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y" }}>
          {cast && (
            <div className="border-y border-border/60 bg-muted/40 px-5 py-4">
              <Entry cast={cast} onOpen={onClose} lead />
            </div>
          )}

          {replies.isLoading ? (
            <LoadingRows />
          ) : failed && comments.length === 0 ? (
            <div className="px-5 py-12 text-center text-sm text-muted-foreground">
              <p>Comments could not be loaded.</p>
              <Button type="button" variant="outline" size="sm" className="mt-3 rounded-full" onClick={() => void replies.refetch()}>
                Try again
              </Button>
            </div>
          ) : comments.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <MessageCircle className="mx-auto h-8 w-8 text-muted-foreground/50" />
              <p className="mt-3 text-sm font-medium text-foreground">No comments yet</p>
              <p className="mt-1 text-xs text-muted-foreground">Replies to this post will appear here.</p>
            </div>
          ) : (
            <ul className="space-y-5 px-5 py-5">
              {comments.map((comment) => (
                <li key={comment.hash}>
                  <Entry cast={comment} onOpen={onClose} />
                </li>
              ))}
            </ul>
          )}

          {replies.hasNextPage && (
            <div className="flex justify-center px-5 pb-5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full rounded-full"
                disabled={replies.isFetchingNextPage}
                onClick={() => void replies.fetchNextPage()}
              >
                {replies.isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : "Show more comments"}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
