import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useRef } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ProfileMediaSlide {
  key: string;
  label: string;
  title: string | null;
  image: string | null;
  icon: string;
}

interface ProfileMediaViewerProps {
  open: boolean;
  onClose: () => void;
  /** Avatars are shown square; headers keep their wide shape. */
  kind: "avatar" | "header";
  slides: ProfileMediaSlide[];
  index: number;
  onIndexChange: (index: number) => void;
}

const roundButton =
  "flex h-9 w-9 items-center justify-center rounded-full bg-background/80 text-foreground shadow-md backdrop-blur-md transition hover:bg-background focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary";

/** The window that opens when a profile's avatar or header is tapped: the picture first, a quiet caption under it. */
export function ProfileMediaViewer(props: ProfileMediaViewerProps) {
  const { open, onClose, index, onIndexChange } = props;
  // While the window closes, keep showing what it had open instead of the other gallery.
  const shown = useRef({ kind: props.kind, slides: props.slides });
  if (open) shown.current = { kind: props.kind, slides: props.slides };
  const { kind, slides } = shown.current;
  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef(0);
  const current = slides[Math.min(index, Math.max(slides.length - 1, 0))];
  const many = slides.length > 1;
  const move = (direction: number) => {
    if (many) onIndexChange((index + direction + slides.length) % slides.length);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        className={cn(
          "w-[calc(100vw-2rem)] gap-0 overflow-hidden rounded-3xl border-0 bg-card p-0 shadow-2xl ring-1 ring-border/60 sm:rounded-3xl [&>button:last-child]:hidden",
          kind === "avatar" ? "max-w-md" : "max-w-4xl",
        )}
      >
        <DialogTitle className="sr-only">{kind === "avatar" ? "Profile avatar" : "Profile header"}</DialogTitle>
        <DialogDescription className="sr-only">
          Swipe or use the arrow buttons to browse this profile's pictures.
        </DialogDescription>
        {current && (
          <>
            <div
              className="relative bg-muted"
              onTouchStart={(event) => {
                touchStartX.current = event.touches[0]?.clientX ?? null;
                touchDeltaX.current = 0;
              }}
              onTouchMove={(event) => {
                if (touchStartX.current !== null) touchDeltaX.current = (event.touches[0]?.clientX ?? 0) - touchStartX.current;
              }}
              onTouchEnd={() => {
                if (Math.abs(touchDeltaX.current) > 48) move(touchDeltaX.current > 0 ? -1 : 1);
                touchStartX.current = null;
                touchDeltaX.current = 0;
              }}
            >
              <img
                key={current.key}
                src={current.image ?? undefined}
                alt={current.title || "Profile picture"}
                className={cn(
                  "block w-full animate-in fade-in-0 duration-200",
                  kind === "avatar" ? "aspect-square object-cover" : "max-h-[70dvh] object-contain",
                )}
              />
              <DialogClose aria-label="Close" className={cn(roundButton, "absolute right-3 top-3")}>
                <X className="h-4 w-4" />
              </DialogClose>
              {many && (
                <>
                  <button type="button" aria-label="Previous picture" onClick={() => move(-1)} className={cn(roundButton, "absolute left-3 top-1/2 -translate-y-1/2")}>
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button type="button" aria-label="Next picture" onClick={() => move(1)} className={cn(roundButton, "absolute right-3 top-1/2 -translate-y-1/2")}>
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
              <img src={current.icon} alt="" className="h-8 w-8 shrink-0 rounded-full" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{current.title}</p>
                <p className="truncate text-xs text-muted-foreground">{current.label}</p>
              </div>
              {many && (
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Pictures">
                  {slides.map((slide, i) => (
                    <button
                      key={slide.key}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={slide.title || slide.label}
                      onClick={() => onIndexChange(i)}
                      className={cn(
                        "h-9 w-9 overflow-hidden rounded-full border-2 transition",
                        i === index ? "border-primary" : "border-transparent opacity-60 hover:opacity-100",
                      )}
                    >
                      <img src={slide.image ?? undefined} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
