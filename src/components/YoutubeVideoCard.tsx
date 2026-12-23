import { useState } from "react";
import { Eye, Play } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { CastText } from "@/components/FarcasterReplies";
import type { YoutubeChannel, YoutubeVideo } from "@/lib/youtube";

/** The YouTube mark: red rounded tile with a white play triangle. */
export function YoutubeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 20" aria-hidden="true" className={className}>
      <path fill="#FF0000" d="M27.4 3.1A3.5 3.5 0 0 0 24.9.6C22.7 0 14 0 14 0S5.3 0 3.1.6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 10 0 10s0 4.7.6 6.9a3.5 3.5 0 0 0 2.5 2.5C5.3 20 14 20 14 20s8.7 0 10.9-.6a3.5 3.5 0 0 0 2.5-2.5C28 14.7 28 10 28 10s0-4.7-.6-6.9Z" />
      <path fill="#FFFFFF" d="M11.2 14.3 18.5 10l-7.3-4.3v8.6Z" />
    </svg>
  );
}

const DESCRIPTION_LIMIT = 180;

/** One uploaded video, laid out like a post; the player loads only when the visitor presses play. */
export function YoutubeVideoCard({ video, channel }: { video: YoutubeVideo; channel: YoutubeChannel | null }) {
  const [playing, setPlaying] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const published = new Date(video.published);
  const long = video.description.length > DESCRIPTION_LIMIT;
  const description = long && !expanded ? `${video.description.slice(0, DESCRIPTION_LIMIT).trimEnd()}…` : video.description;

  return (
    <article className="feed-post">
      <div className="feed-post-head">
        <div className="feed-post-avatar">
          <YoutubeMark className="w-4 h-auto" />
        </div>
        <div className="min-w-0">
          <div className="feed-post-name">{channel?.title || "YouTube"}</div>
          <div className="feed-post-meta">
            Video{Number.isNaN(published.getTime()) ? "" : ` · ${formatDistanceToNow(published, { addSuffix: true })}`}
          </div>
        </div>
        <a
          href={video.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open on YouTube"
          className="feed-post-source"
        >
          <YoutubeMark className="w-4 h-auto" />
        </a>
      </div>

      <h3 className="feed-post-heading">{video.title}</h3>

      <div className="feed-post-media aspect-video">
        {playing ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&playsinline=1&rel=0`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play video: ${video.title}`}
            className="group relative block h-full w-full outline-hidden focus-visible:ring-2 focus-visible:ring-primary"
          >
            <img
              src={video.thumbnail}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            <span className="absolute inset-0 flex items-center justify-center bg-foreground/10 transition group-hover:bg-foreground/20">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg">
                <Play className="h-5 w-5 translate-x-0.5 fill-current" />
              </span>
            </span>
          </button>
        )}
      </div>

      {description && (
        <p className="feed-post-text">
          <CastText text={description} />
          {long && (
            <>
              {" "}
              <button
                type="button"
                onClick={() => setExpanded((open) => !open)}
                className="text-xs font-semibold text-primary underline-offset-2 hover:underline"
              >
                {expanded ? "Show less" : "Show more"}
              </button>
            </>
          )}
        </p>
      )}

      {video.views !== null && (
        <div className="feed-post-stats" aria-label={`${video.views} views`}><span className="feed-post-stat">
          <Eye className="w-3.5 h-3.5" />
          {video.views.toLocaleString("en-GB")} views</span>
        </div>
      )}
    </article>
  );
}
