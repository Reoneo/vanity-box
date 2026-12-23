import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { imageUrl, webUrl, type PostPreview } from "@/lib/postPreview";

export function PostLinkPreview({ preview }: { preview: PostPreview }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const url = webUrl(preview.url);
  if (!url) return null;
  const image = imageUrl(preview.image);
  const hostname = new URL(url).hostname.replace(/^www\./, "");
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      aria-label={`Open link preview: ${preview.title || hostname}`}
      className="mt-3 block overflow-hidden rounded-[14px] border border-border/15 bg-muted/30 transition hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
      {image && failedImage !== image && (
        <img src={image} alt={preview.title || hostname} loading="lazy" referrerPolicy="no-referrer"
          className="aspect-[1.91/1] w-full object-cover bg-muted"
          onError={() => setFailedImage(image)} />
      )}
      <div className="min-w-0 space-y-1 p-3">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">{hostname}</span><ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
        </div>
        {preview.title && <div className="line-clamp-2 break-words text-sm font-semibold text-foreground">{preview.title}</div>}
        {preview.description && <p className="line-clamp-2 break-words text-xs leading-relaxed text-muted-foreground">{preview.description}</p>}
      </div>
    </a>
  );
}