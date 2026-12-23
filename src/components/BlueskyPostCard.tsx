import { Heart, MessageCircle, Repeat2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import blueskyMark from "@/assets/bluesky-butterfly.png.asset.json";
import { CastText } from "@/components/FarcasterReplies";
import type { BlueskyPost } from "@/lib/bluesky";
import { PostLinkPreview } from "@/components/PostLinkPreview";
import { PostImages } from "@/components/PostImages";

/** One Bluesky post, laid out like a Farcaster post. */
export function BlueskyPostCard({ post }: { post: BlueskyPost }) {
  return (
    <article className="feed-post">
      {post.reposted && (
        <div className="feed-post-note">
          <Repeat2 className="w-3.5 h-3.5" /> Reposted
        </div>
      )}
      <div className="feed-post-head">
        {post.author.avatar ? (
          <img
            src={post.author.avatar}
            alt=""
            loading="lazy"
            className="feed-post-avatar"
          />
        ) : (
          <div className="feed-post-avatar" />
        )}
        <div className="min-w-0">
          <div className="feed-post-name">{post.author.displayName}</div>
          <div className="feed-post-meta">
            @{post.author.handle} · {formatDistanceToNow(new Date(post.timestamp), { addSuffix: true })}
          </div>
        </div>
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on Bluesky"
          className="feed-post-source"
        >
          <img src={blueskyMark.url} alt="" width={16} height={16} className="w-4 h-4 object-contain" />
        </a>
      </div>

      {post.text && (
        <p className="feed-post-text">
          <CastText text={post.text} />
        </p>
      )}

      <PostImages images={post.images.length ? post.images : post.image ? [{ url: post.image }] : []} />

      {post.preview && <PostLinkPreview preview={post.preview} />}

      <div className="feed-post-stats">
        <span className="feed-post-stat" aria-label={`${post.replyCount} replies`}>
          <MessageCircle className="w-3.5 h-3.5" />
          {post.replyCount}
        </span>
        <span className="feed-post-stat" aria-label={`${post.repostCount} reposts`}>
          <Repeat2 className="w-3.5 h-3.5" />
          {post.repostCount}
        </span>
        <span className="feed-post-stat" aria-label={`${post.likeCount} likes`}>
          <Heart className="w-3.5 h-3.5" />
          {post.likeCount}
        </span>
      </div>
    </article>
  );
}
