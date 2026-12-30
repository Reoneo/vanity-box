import type { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

// Narrow, temporary untyped schema boundary until the pending migration regenerates types.
const publicSearchDb = (): SupabaseClient => supabase;

export function searchDomain(value: string): string | null {
  const name = value.trim().toLowerCase();
  return name.length <= 200 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name) ? name : null;
}

export function searchIdLabel(name: string): string {
  return name.split('.').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('.');
}

export async function recordDomainSearch(value: string, db = publicSearchDb()): Promise<void> {
  const name = searchDomain(value);
  if (!name) return;
  try {
    await db.rpc('record_profile_search', { searched_name: name });
  } catch { /* Search navigation never waits for analytics. */ }
}

export async function popularDomainSearches(db = publicSearchDb()): Promise<string[]> {
  const { data, error } = await db.from('profile_search_counts')
    .select('domain_name').order('search_count', { ascending: false })
    .order('last_searched_at', { ascending: false }).order('domain_name')
    .limit(8).abortSignal(AbortSignal.timeout(4000));
  if (error) throw new Error('Popular searches are unavailable');
  return (data ?? []).flatMap((row: { domain_name: string }) => {
    const name = searchDomain(row.domain_name);
    return name ? [name] : [];
  });
}