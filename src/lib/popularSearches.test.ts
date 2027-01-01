import { describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { popularDomainSearches, recordDomainSearch, searchDomain, shouldRecordDomainSearch } from './popularSearches';

vi.mock('@/integrations/supabase/client', () => ({ supabase: {} }));

describe('site-wide searched IDs', () => {
  it('normalizes domain IDs and excludes raw wallets and plain search terms', () => {
    expect(searchDomain(' Mr.Vanity ')).toBe('mr.vanity');
    expect(searchDomain('0x' + 'ab'.repeat(32))).toBeNull();
    expect(searchDomain('claimname')).toBeNull();
  });
  it('records one submitted ID without storing visitor identity', async () => {
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await recordDomainSearch('Mr.Vanity', { rpc } as unknown as SupabaseClient<Database>, 'vanity.box');
    expect(rpc).toHaveBeenCalledExactlyOnceWith('record_profile_search', { searched_name: 'mr.vanity' });
  });
  it.each([
    'localhost', '127.0.0.1',
    'id-preview--7531083c-c70e-4d19-bd87-5efe8beff8c5.lovable.app',
    'id-preview-6--7531083c-c70e-4d19-bd87-5efe8beff8c5.lovable.app',
    'id-preview-abc123--7531083c-c70e-4d19-bd87-5efe8beff8c5.lovable.app',
    'preview--ens-vanity-hub.lovable.app',
    'live--7531083c-c70e-4d19-bd87-5efe8beff8c5.workspace.lovable.app',
    'vanity.box.example.com', '',
  ])('does not add preview or development searches from %s', async (hostname) => {
    const rpc = vi.fn();
    await recordDomainSearch('Mr.Vanity', { rpc } as unknown as SupabaseClient<Database>, hostname);
    expect(rpc).not.toHaveBeenCalled();
  });
  it.each(['vanity.box', 'www.vanity.box', 'ens-vanity-hub.lovable.app'])('counts searches on published host %s', async (hostname) => {
    expect(shouldRecordDomainSearch(hostname)).toBe(true);
    const rpc = vi.fn().mockResolvedValue({ error: null });
    await recordDomainSearch('Mr.Vanity', { rpc } as unknown as SupabaseClient<Database>, hostname);
    expect(rpc).toHaveBeenCalledExactlyOnceWith('record_profile_search', { searched_name: 'mr.vanity' });
  });
  it('lists only IDs searched in the last 24 hours, newest first', async () => {
    const query = { select: vi.fn().mockReturnThis(), gte: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(), abortSignal: vi.fn().mockResolvedValue({ data: [{ domain_name: 'mr.vanity' }], error: null }) };
    const from = vi.fn().mockReturnValue(query);
    const now = Date.parse('2027-01-01T00:50:00.000Z');
    expect(await popularDomainSearches({ from } as unknown as SupabaseClient<Database>, now)).toEqual(['mr.vanity']);
    expect(from).toHaveBeenCalledWith('profile_search_counts');
    expect(query.gte).toHaveBeenCalledExactlyOnceWith('last_searched_at', '2026-12-31T00:50:00.000Z');
    expect(query.order.mock.calls).toEqual([['last_searched_at', { ascending: false }], ['domain_name']]);
    expect(query.limit).toHaveBeenCalledWith(8);
  });
});
