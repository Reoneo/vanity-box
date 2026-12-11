import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import blueskyMark from "@/assets/bluesky-butterfly.png.asset.json";
import { CastText } from "@/components/FarcasterReplies";
import type { BlueskyPost } from "@/lib/bluesky";
import { PostLinkPreview } from "@/components/PostLinkPreview";

/** One Bluesky post, laid out like a Farcaster post. */
export function BlueskyPostCard({ post }: { post: BlueskyPost }) {
  return (
    <article className="rounded-2xl border border-primary/30 bg-card p-3 text-left">
      {post.reposted && (
        <div className="mb-2 flex items-center gap-1 text-xs text-muted-foreground">
          <Repeat2 className="w-3.5 h-3.5" /> Reposted
        </div>
      )}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
        {post.author.avatar ? (
          <img
            src={post.author.avatar}
            alt=""
            loading="lazy"
            className="w-8 h-8 rounded-full object-cover bg-muted border border-primary/30"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-muted border border-primary/30" />
        )}
        <div className="min-w-0">
          <div className="text-sm font-semibold text-foreground truncate">{post.author.displayName}</div>
          <div className="text-xs text-muted-foreground truncate">
            @{post.author.handle} · {formatDistanceToNow(new Date(post.timestamp), { addSuffix: true })}
          </div>
        </div>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on Bluesky"
          className="w-8 h-8 flex items-center justify-center rounded-full transition hover:bg-primary/10"
        >
          <img src={blueskyMark.url} alt="" width={16} height={16} className="w-4 h-4 object-contain" />
        </a>
      </div>

      {post.text && (
        <p className="mt-2 text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed">
          <CastText text={post.text} />
        </p>
      )}

      {post.image && (
        <img
          src={post.image}
          alt="Post media"
          loading="lazy"
          className="mt-2 w-full max-h-80 object-cover rounded-xl border border-primary/20 bg-muted"
          onError={(e) => {
            e.currentTarget.style.display = "none";
          }}
        />
      )}

      {post.preview && <PostLinkPreview preview={post.preview} />}

      <div className="mt-2 flex items-center gap-6 text-xs text-muted-foreground tabular-nums">
        <span className="flex items-center gap-1" aria-label={`${post.replyCount} replies`}>
          <MessageCircle className="w-3.5 h-3.5" />
          {post.replyCount}
        </span>
        <span className="flex items-center gap-1" aria-label={`${post.repostCount} reposts`}>
          <Repeat2 className="w-3.5 h-3.5" />
          {post.repostCount}
        </span>
        <span className="flex items-center gap-1" aria-label={`${post.likeCount} likes`}>
          <Heart className="w-3.5 h-3.5" />
          {post.likeCount}
        </span>
      </div>
    </article>
  );
}
