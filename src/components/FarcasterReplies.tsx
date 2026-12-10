import { Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, CornerDownRight, Heart, Loader2, MessageCircle, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { farcasterProfileTarget, threadReplies } from "@/lib/farcaster";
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

export const nameOf = (user: FarcasterUser) => user.display_name || user.username;

/**
 * Opens the person's vanity.box profile when they have a .eth name or a
 * wallet, otherwise their Farcaster page.
 */
export function ProfileLink({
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

export function Avatar({ user, size }: { user: FarcasterUser; size: string }) {
  return (
    <img
      src={user.pfp_url}
      alt=""
      loading="lazy"
      className={`${size} shrink-0 rounded-full bg-muted object-cover ring-1 ring-border transition group-hover:ring-primary`}
    />
  );
}

export const FOCUS = "outline-hidden focus-visible:ring-2 focus-visible:ring-primary";

/** Name, handle and time on one line; the name opens the person's profile. */
function NameLine({ cast, onOpen, arrow = false }: { cast: FarcasterCast; onOpen: () => void; arrow?: boolean }) {
  const time = shortTime(cast.timestamp);
  return (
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
      {arrow && (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5 group-hover:text-primary" />
      )}
    </ProfileLink>
  );
}

function Counts({ cast }: { cast: FarcasterCast }) {
  return (
    <div className="mt-1.5 flex items-center gap-4 text-xs tabular-nums text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <Heart className="h-3.5 w-3.5" />
        {cast.reactions?.likes_count ?? 0}
      </span>
      <span className="flex items-center gap-1.5">
        <MessageCircle className="h-3.5 w-3.5" />
        {cast.replies?.count ?? 0}
      </span>
    </div>
  );
}

/** The post the comments belong to, shown at the top of the window. */
function LeadPost({ cast, onOpen }: { cast: FarcasterCast; onOpen: () => void }) {
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
      <ProfileLink user={cast.author} onOpen={onOpen} decorative className={`group self-start rounded-full ${FOCUS}`}>
        <Avatar user={cast.author} size="h-11 w-11" />
      </ProfileLink>
      <div className="min-w-0">
        <NameLine cast={cast} onOpen={onOpen} arrow />
        {cast.text && (
          <p className="mt-1 whitespace-pre-wrap break-words text-[0.95rem] leading-relaxed text-foreground">
            <CastText text={cast.text} />
          </p>
        )}
      </div>
    </div>
  );
}

/** Replies shown under a comment before "Show more replies" is needed. */
const REPLIES_SHOWN = 3;

/**
 * One comment with the replies to it. The replies sit in a tinted bubble each,
 * joined to the comment by a line down from its picture; a reply that answers
 * another reply says whom it answers.
 */
function CommentThread({ comment, onOpen }: { comment: FarcasterCast; onOpen: () => void }) {
  const replies = threadReplies(comment);
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? replies : replies.slice(0, REPLIES_SHOWN);
  const hidden = replies.length - shown.length;

  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
      <div className="flex flex-col items-center">
        <ProfileLink user={comment.author} onOpen={onOpen} decorative className={`group rounded-full ${FOCUS}`}>
          <Avatar user={comment.author} size="h-9 w-9" />
        </ProfileLink>
        {replies.length > 0 && <span aria-hidden className="mt-2 w-0.5 flex-1 rounded-full bg-border" />}
      </div>
      <div className="min-w-0">
        <NameLine cast={comment} onOpen={onOpen} arrow />
        {comment.text && (
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
            <CastText text={comment.text} />
          </p>
        )}
        <Counts cast={comment} />

        {replies.length > 0 && (
          <ul aria-label={`Replies to ${nameOf(comment.author)}`} className="mt-3 space-y-2">
            {shown.map(({ cast: reply, replyingTo }) => (
              <li key={reply.hash} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2.5 rounded-2xl bg-muted/60 px-3 py-2.5">
                <ProfileLink user={reply.author} onOpen={onOpen} decorative className={`group self-start rounded-full ${FOCUS}`}>
                  <Avatar user={reply.author} size="h-7 w-7" />
                </ProfileLink>
                <div className="min-w-0">
                  <NameLine cast={reply} onOpen={onOpen} />
                  {replyingTo && (
                    <p className="mt-0.5 flex min-w-0 items-center gap-1 text-xs text-muted-foreground">
                      <CornerDownRight className="h-3 w-3 shrink-0" />
                      <span className="truncate">
                        Replying to <span className="font-medium text-foreground">@{replyingTo.username}</span>
                      </span>
                    </p>
                  )}
                  {reply.text && (
                    <p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
                      <CastText text={reply.text} />
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {(hidden > 0 || (expanded && replies.length > REPLIES_SHOWN)) && (
          <button
            type="button"
            onClick={() => setExpanded((open) => !open)}
            className={`mt-2 rounded-full px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10 ${FOCUS}`}
          >
            {hidden > 0 ? `Show ${hidden} more ${hidden === 1 ? "reply" : "replies"}` : "Show fewer replies"}
          </button>
        )}
      </div>
    </div>
  );
}

export function LoadingRows({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-5 px-5 py-5">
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

/** The shared pop-up frame of the Farcaster windows: title, count, close button, scrolling body. */
export function FarcasterPopup({
  open,
  onClose,
  title,
  count,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  count: number;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="grid max-h-[84dvh] w-[calc(100vw-1.5rem)] max-w-lg grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden rounded-3xl border-border/60 bg-background p-0 shadow-2xl sm:rounded-3xl [&>button:last-child]:hidden">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 pb-3 pt-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <DialogTitle className="text-lg font-semibold tracking-tight">{title}</DialogTitle>
            <span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-foreground">{count}</span>
            <DialogDescription className="sr-only">{description}</DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              aria-label={`Close ${title.toLowerCase()}`}
              className="h-9 w-9 rounded-full bg-muted/70 text-foreground hover:bg-muted"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>
        <div className="overflow-y-auto overscroll-contain" style={{ touchAction: "pan-y" }}>
          {children}
        </div>
      </DialogContent>
    </Dialog>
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
    <FarcasterPopup
      open={Boolean(cast)}
      onClose={onClose}
      title="Comments"
      count={cast?.replies?.count ?? 0}
      description="Comments on this post. Choose a name to view that person's profile."
    >
      {cast && (
        <div className="border-y border-border/60 bg-muted/40 px-5 py-4">
          <LeadPost cast={cast} onOpen={onClose} />
        </div>
      )}

      {replies.isLoading ? (
        <LoadingRows label="Loading comments" />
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
        <ul className="divide-y divide-border/60 px-5">
          {comments.map((comment) => (
            <li key={comment.hash} className="py-4">
              <CommentThread comment={comment} onOpen={onClose} />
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
    </FarcasterPopup>
  );
}
