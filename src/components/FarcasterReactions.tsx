import { useInfiniteQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Heart, Loader2, Repeat2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, FOCUS, FarcasterPopup, LoadingRows, ProfileLink, nameOf } from "@/components/FarcasterReplies";
import { getFarcasterReactions } from "@/lib/farcaster.functions";
import type { FarcasterCast } from "@/types/farcaster";

export type ReactionKind = "likes" | "recasts";

const COPY = {
  likes: { title: "Likes", none: "No likes yet", hint: "People who like this post will appear here.", Icon: Heart },
  recasts: { title: "Reposts", none: "No reposts yet", hint: "People who repost this will appear here.", Icon: Repeat2 },
} as const;

/** Pop-up listing the people who liked or reposted one Farcaster post; each opens their profile. */
export function FarcasterReactions({
  cast,
  kind,
  onClose,
}: {
  cast: FarcasterCast | null;
  kind: ReactionKind;
  onClose: () => void;
}) {
  const fetchReactions = useServerFn(getFarcasterReactions);
  const hash = cast?.hash ?? "";
  const { title, none, hint, Icon } = COPY[kind];
  const list = useInfiniteQuery({
    queryKey: ["farcaster-reactions", kind, hash],
    enabled: Boolean(hash),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => fetchReactions({ data: { hash, kind, ...(pageParam ? { cursor: pageParam } : {}) } }),
    getNextPageParam: (last) => (last.users.length > 0 ? last.cursor : null),
    staleTime: 60_000,
  });
  const seen = new Set<number>();
  const people = (list.data?.pages ?? [])
    .flatMap((page) => page.users)
    .filter((u) => (seen.has(u.fid) ? false : (seen.add(u.fid), true)));
  const failed = list.isError || Boolean(list.data?.pages[0]?.error);
  const total = kind === "likes" ? (cast?.reactions?.likes_count ?? 0) : (cast?.reactions?.recasts_count ?? 0);

  return (
    <FarcasterPopup
      open={Boolean(cast)}
      onClose={onClose}
      title={title}
      count={total}
      description={`${title} on this post. Choose a name to view that person's profile.`}
    >
      <div className="border-t border-border/60">
        {list.isLoading ? (
          <LoadingRows label={`Loading ${title.toLowerCase()}`} />
        ) : failed && people.length === 0 ? (
          <div className="px-5 py-12 text-center text-sm text-muted-foreground">
            <p>This list could not be loaded.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3 rounded-full" onClick={() => void list.refetch()}>
              Try again
            </Button>
          </div>
        ) : people.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <Icon className="mx-auto h-8 w-8 text-muted-foreground/50" />
            <p className="mt-3 text-sm font-medium text-foreground">{none}</p>
            <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
          </div>
        ) : (
          <ul className="px-2 py-2">
            {people.map((person) => (
              <li key={person.fid}>
                <ProfileLink
                  user={person}
                  onOpen={onClose}
                  className={`group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-muted/60 ${FOCUS}`}
                >
                  <Avatar user={person} size="h-10 w-10" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-foreground group-hover:text-primary">{nameOf(person)}</span>
                    <span className="block truncate text-xs text-muted-foreground">@{person.username}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5 group-hover:text-primary" />
                </ProfileLink>
              </li>
            ))}
          </ul>
        )}

        {list.hasNextPage && (
          <div className="flex justify-center px-5 pb-5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full rounded-full"
              disabled={list.isFetchingNextPage}
              onClick={() => void list.fetchNextPage()}
            >
              {list.isFetchingNextPage ? <Loader2 className="h-4 w-4 animate-spin" /> : "Show more"}
            </Button>
          </div>
        )}
      </div>
    </FarcasterPopup>
  );
}
