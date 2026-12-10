import { useEffect, useState } from "react";

const LOAD_TIMEOUT_MS = 10000;

/**
 * Returns the first picture in `candidates` that actually loads, trying them in
 * order. A linked profile can name a picture whose address no longer answers;
 * the next candidate (the name's own picture) is then shown instead of a blank.
 */
export function useFirstLoadableImage(candidates: Array<string | null | undefined>): {
  src: string | null;
  pending: boolean;
} {
  const list = candidates.filter((c): c is string => !!c);
  const key = list.join("\n");
  const [state, setState] = useState<{ key: string; src: string | null; pending: boolean }>({
    key,
    src: null,
    pending: list.length > 0,
  });

  useEffect(() => {
    const urls = key ? key.split("\n") : [];
    if (urls.length === 0) {
      setState({ key, src: null, pending: false });
      return undefined;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setState({ key, src: null, pending: true });

    const tryAt = (index: number) => {
      if (cancelled) return;
      const url = urls[index];
      if (!url) {
        setState({ key, src: null, pending: false });
        return;
      }
      const img = new Image();
      let settled = false;
      const next = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        tryAt(index + 1);
      };
      img.onload = () => {
        if (settled || cancelled) return;
        settled = true;
        clearTimeout(timer);
        setState({ key, src: url, pending: false });
      };
      img.onerror = next;
      // A picture that never answers must not hold back the next one; the last one may take its time.
      if (index < urls.length - 1) timer = setTimeout(next, LOAD_TIMEOUT_MS);
      img.src = url;
    };
    tryAt(0);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [key]);

  // A new list has not been tried yet: report it as pending rather than showing the old picture.
  if (state.key !== key) return { src: null, pending: list.length > 0 };
  return { src: state.src, pending: state.pending };
}
