import { useQuery } from '@tanstack/react-query';
import { popularDomainSearches, searchIdLabel } from '@/lib/popularSearches';

export function RecentSearches({ onSearch }: { onSearch: (name: string) => void }) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['popular-domain-searches'],
    queryFn: () => popularDomainSearches(),
    staleTime: 30_000,
    refetchOnMount: 'always',
    retry: false,
  });

  return (
    <section aria-label="Recent Searches" className="w-full max-w-md mt-4 text-center">
      <h2 className="text-base font-semibold text-foreground">Recent Searches</h2>
      <p className="mt-1 text-xs text-muted-foreground">IDs searched on Vanity in the last 24 hours</p>
      {isPending ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Loading searched IDs…</p>
      ) : isError ? (
        <p role="status" className="mt-4 text-sm text-muted-foreground">Popular searches are unavailable right now.</p>
      ) : !data?.length ? (
        <p className="mt-4 text-sm text-muted-foreground">No IDs have been searched in the last 24 hours.</p>
      ) : (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {data.map((name) => (
            <button key={name} type="button" onClick={() => onSearch(name)}
              className="max-w-full truncate rounded-full border border-border bg-card px-4 py-2 text-sm text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
              {searchIdLabel(name)}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}