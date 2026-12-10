export interface FeedSource<T> {
  items: T[];
  /** Older items of this source are still to be loaded. */
  hasMore: boolean;
}

export interface MergedFeed<T> {
  items: T[];
  /** Index of the source to load next, or null when everything is shown. */
  loadFrom: number | null;
}

/**
 * Several feeds as one, newest first. A source with older pages still to load
 * could hold items newer than what the others already show, so nothing older
 * than its oldest loaded item is shown until its next page arrives: the date
 * order on screen never changes as more loads.
 */
export function mergeFeeds<T>(sources: FeedSource<T>[], timeOf: (item: T) => number): MergedFeed<T> {
  let horizon = -Infinity;
  let loadFrom: number | null = null;
  sources.forEach((source, index) => {
    if (!source.hasMore) return;
    const oldest = source.items.length ? Math.min(...source.items.map(timeOf)) : Infinity;
    if (loadFrom === null || oldest > horizon) {
      horizon = oldest;
      loadFrom = index;
    }
  });
  const items = sources
    .flatMap((source) => source.items)
    .filter((item) => timeOf(item) >= horizon)
    .sort((a, b) => timeOf(b) - timeOf(a));
  return { items, loadFrom };
}
