import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { popularDomainSearches, recordDomainSearch, searchDomain } from './popularSearches';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

describe('site-wide searched IDs', () => {
  it('normalizes domain IDs and excludes raw wallets and plain search terms', () => {
    expect(searchDomain(' Mr.Vanity ')).toBe('mr.vanity');
    expect(searchDomain('0x' + 'ab'.repeat(32))).toBeNull();
    expect(searchDomain('claimname')).toBeNull();
  });
  it('records one submitted ID without storing visitor identity', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await recordDomainSearch('Mr.Vanity', { rpc } as unknown as SupabaseClient<Database>);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('record_profile_search', { searched_name: 'mr.vanity' });
  });
  it('asks for eight site-wide IDs ordered by popularity, with newest search breaking ties', async () => {
    const query = { select: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), abortSignal: vi.fn().mockResolvedValue({ data: [{ domain_name: 'mr.vanity' }], error: null }) };
    const from = vi.fn().mockReturnValue(query);
    expect(await popularDomainSearches({ from } as unknown as SupabaseClient<Database>)).toEqual(['mr.vanity']);
    expect(from).toHaveBeenCalledWith('profile_search_counts');
    expect(query.order.mock.calls).toEqual([['search_count', { ascending: false }], ['last_searched_at', { ascending: false }], ['domain_name']]);
    expect(query.limit).toHaveBeenCalledWith(8);
  });
});