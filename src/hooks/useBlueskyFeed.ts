import { useCallback, useEffect, useRef, useState } from "react";
import { fetchBlueskyPage, type BlueskyPost } from "@/lib/bluesky";

const PAGE_SIZE = 25;

/** A profile's Bluesky posts, newest first, from the first handle that has an account. */
export function useBlueskyFeed(handles: string[]) {
  const [posts, setPosts] = useState<BlueskyPost[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [actor, setActor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const key = handles.join(",");

  useEffect(() => {
    setPosts([]);
    setCursor(null);
    setActor(null);
    const candidates = key ? key.split(",") : [];
    if (candidates.length === 0) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    (async () => {
      try {
        for (const handle of candidates) {
          const page = await fetchBlueskyPage(handle, null, PAGE_SIZE, controller.signal);
          if (controller.signal.aborted) return;
          if (!page) continue;
          setPosts(page.posts);
          setCursor(page.posts.length > 0 ? page.cursor : null);
          setActor(handle);
          return;
        }
      } catch (err) {
        if (!controller.signal.aborted) console.warn("Bluesky feed unavailable:", err);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [key]);

  const loadMore = useCallback(async () => {
    const signal = abortRef.current?.signal;
    if (!cursor || !actor || loadingMore || !signal || signal.aborted) return;
    setLoadingMore(true);
    try {
      const page = await fetchBlueskyPage(actor, cursor, PAGE_SIZE, signal);
      if (signal.aborted) return;
      const fresh = page?.posts ?? [];
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.uri + p.timestamp));
        return [...prev, ...fresh.filter((p) => !seen.has(p.uri + p.timestamp))];
      });
      setCursor(fresh.length > 0 ? (page?.cursor ?? null) : null);
    } catch (err) {
      if (!signal.aborted) {
        console.warn("Could not load more Bluesky posts:", err);
        setCursor(null);
      }
    } finally {
      if (!signal.aborted) setLoadingMore(false);
    }
  }, [cursor, actor, loadingMore]);

  return { posts, hasMore: Boolean(cursor), loading, loadingMore, loadMore };
}
