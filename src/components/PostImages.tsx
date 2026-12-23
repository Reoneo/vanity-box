import { useState } from "react";
import { ImageOff } from "lucide-react";
import { imageUrl } from "@/lib/postPreview";

export interface PostImage {
  url: string;
  fallback?: string | undefined;
  alt?: string | undefined;
}

function Attachment({ image }: { image: PostImage }) {
  const [failed, setFailed] = useState<string[]>([]);
  const candidates = [imageUrl(image.url), imageUrl(image.fallback)].filter(
    (url): url is string => Boolean(url),
  );
  const source = candidates.find((url) => !failed.includes(url));
  if (!source) return (
    <a href={candidates[0]} target="_blank" rel="noopener noreferrer"
      className="flex min-h-32 items-center justify-center gap-2 rounded-[14px] border border-border/15 bg-muted/30 text-xs text-muted-foreground">
      <ImageOff className="h-4 w-4" /> Image unavailable
    </a>
  );
  return (
    <a href={imageUrl(image.url) ?? source} target="_blank" rel="noopener noreferrer" className="block min-w-0 overflow-hidden rounded-[14px] border border-border/15 bg-muted/30">
      <img src={source} alt={image.alt || "Post image"} loading="lazy" decoding="async" referrerPolicy="no-referrer"
        className="max-h-96 w-full object-contain"
        onError={() => setFailed((previous) => [...previous, source])} />
    </a>
  );
}

export function PostImages({ images }: { images: PostImage[] }) {
  if (!images.length) return null;
  return <div className="mt-3 grid gap-2">{images.map((image) => <Attachment key={image.url} image={image} />)}</div>;
}