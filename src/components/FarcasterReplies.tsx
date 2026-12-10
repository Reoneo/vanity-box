import { Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { formatDistanceToNow } from "date-fns";
import { Heart, Loader2, MessageCircle, X } from "lucide-react";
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

const timeAgo = (timestamp: string) => {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? "" : formatDistanceToNow(date, { addSuffix: true });
};

/**
 * A Farcaster user's picture and name. Opens their vanity.box profile when
 * they have a .eth name or a wallet, otherwise their Farcaster page.
 */
function AuthorLink({ user, onOpen, children }: { user: FarcasterUser; onOpen: () => void; children: ReactNode }) {
  const target = farcasterProfileTarget(user);
  const className =
    "group grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 rounded-xl text-left outline-hidden focus-visible:ring-2 focus-visible:ring-primary";
  if (target) {
    return (
      <Link
        to="/$username"
        params={{ username: target }}
        onClick={onOpen}
        aria-label={`View ${user.display_name || user.username}'s profile`}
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
      aria-label={`View ${user.display_name || user.username} on Farcaster`}
      className={className}
    >
      {children}
    </a>
  );
}

function Author({ user, timestamp, onOpen }: { user: FarcasterUser; timestamp: string; onOpen: () => void }) {
  return (
    <AuthorLink user={user} onOpen={onOpen}>
      <img
        src={user.pfp_url}
        alt=""
        loading="lazy"
        className="h-9 w-9 shrink-0 rounded-full border border-primary/30 bg-muted object-cover transition group-hover:border-primary"
      />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-foreground group-hover:text-primary">
          {user.display_name || user.username}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          @{user.username}
          {timeAgo(timestamp) ? ` · ${timeAgo(timestamp)}` : ""}
        </span>
      </span>
    </AuthorLink>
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

  return (
    <Dialog open={Boolean(cast)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="grid max-h-[82dvh] w-[calc(100vw-1.5rem)] max-w-lg grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-3xl border-border/60 p-0 sm:rounded-3xl [&>button:last-child]:hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/60 px-4 py-3">
          <div className="min-w-0">
            <DialogTitle className="text-base font-semibold">Comments</DialogTitle>
            <DialogDescription className="truncate text-xs">
              {cast ? `${cast.replies?.count ?? 0} on this post · tap a name to view their profile` : ""}
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button type="button" size="icon" variant="ghost" aria-label="Close comments" className="h-9 w-9 rounded-full">
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 py-3" style={{ touchAction: "pan-y" }}>
          {cast && (
            <div className="rounded-2xl bg-muted/50 p-3">
              <Author user={cast.author} timestamp={cast.timestamp} onOpen={onClose} />
              {cast.text && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                  <CastText text={cast.text} />
                </p>
              )}
            </div>
          )}

          {replies.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" /> Loading comments…
            </div>
          ) : failed && comments.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <p>Comments could not be loaded.</p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void replies.refetch()}>
                Try again
              </Button>
            </div>
          ) : comments.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No comments yet.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {comments.map((comment) => (
                <li key={comment.hash} className="py-3">
                  <Author user={comment.author} timestamp={comment.timestamp} onOpen={onClose} />
                  {comment.text && (
                    <p className="mt-1.5 whitespace-pre-wrap break-words pl-[2.875rem] text-sm leading-relaxed text-foreground">
                      <CastText text={comment.text} />
                    </p>
                  )}
                  <div className="mt-1.5 flex items-center gap-4 pl-[2.875rem] text-xs tabular-nums text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5" />
                      {comment.replies?.count ?? 0}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="h-3.5 w-3.5" />
                      {comment.reactions?.likes_count ?? 0}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {replies.hasNextPage && (
            <div className="flex justify-center pb-2 pt-1">
              <Button
                type="button"
                variant="outline"
                size="sm"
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
