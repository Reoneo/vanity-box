import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export function searchDomain(value: string): string | null {
  const name = value.trim().toLowerCase();
  return name.length <= 200 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name) ? name : null;
}

export function searchIdLabel(name: string): string {
  return name.split('.').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('.');
}

// Count only the published site's known hosts, never development or built previews.
export function shouldRecordDomainSearch(hostname: string): boolean {
  return ['vanity.box', 'www.vanity.box', 'ens-vanity-hub.lovable.app'].includes(hostname.toLowerCase());
}

export async function recordDomainSearch(
  value: string,
  db: SupabaseClient<Database> = supabase,
  hostname: string = typeof window === 'undefined' ? '' : window.location.hostname,
): Promise<void> {
  if (!shouldRecordDomainSearch(hostname)) return;
  const name = searchDomain(value);
  if (!name) return;
  try {
    await db.rpc('record_profile_search', { searched_name: name });
  } catch { /* Search navigation never waits for analytics. */ }
}

export const RECENT_SEARCH_WINDOW_MS = 24 * 60 * 60 * 1000;

// IDs searched in the last 24 hours, newest first.
export async function popularDomainSearches(
  db: SupabaseClient<Database> = supabase,
  now: number = Date.now(),
): Promise<string[]> {
  const since = new Date(now - RECENT_SEARCH_WINDOW_MS).toISOString();
  const { data, error } = await db.from('profile_search_counts')
    .select('domain_name').gte('last_searched_at', since)
    .order('last_searched_at', { ascending: false }).order('domain_name')
    .limit(8).abortSignal(AbortSignal.timeout(4000));
  if (error) throw new Error('Popular searches are unavailable');
  return (data ?? []).flatMap((row: { domain_name: string }) => {
    const name = searchDomain(row.domain_name);
    return name ? [name] : [];
  });
}
