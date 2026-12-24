import { afterEach, describe, expect, it, vi } from 'vitest';
import { blueskyAccountInput, ownedVanityNames } from './vanityBluesky';
import { fetchVanityNamePage, fetchHandleStatus, resolveBlueskyAccount } from './vanityBluesky.server';
import { handleFor, vanityLabel, labelFromHost } from './blueskyHandle';

const wallet = '0xf47eca860a1ff9ad4c7fa832fbc05a4eb0e8329f';
describe('Vanity Bluesky selection', () => {
  it('offers only owned .vanity names that can become handles, without duplicates', () => {
    expect(ownedVanityNames([
      { domain: 'Mrs.Vanity', meta: { owner: wallet.toUpperCase() } },
      { domain: 'mrs.vanity', meta: { owner: wallet } },
      { domain: 'maleek.vanity', meta: { owner: wallet } },
      { domain: 'other.vanity', meta: { owner: '0x123' } },
      { domain: 'foo.crypto', meta: { owner: wallet } },
      { domain: 'www.vanity', meta: { owner: wallet } },
    ], wallet)).toEqual(['mrs.vanity', 'maleek.vanity']);
  });
  it('makes mrs.vanity.box from Mrs.vanity and identifies the name host', () => {
    expect(handleFor(vanityLabel('Mrs.vanity')!)).toBe('mrs.vanity.box');
    expect(labelFromHost('mrs.vanity.box')).toBe('mrs');
    expect(labelFromHost('id.vanity.box')).toBeNull();
    expect(labelFromHost('vanity.box')).toBeNull();
  });
  it('accepts the existing account handle, its profile link or its DID, not arbitrary links', () => {
    expect(blueskyAccountInput('@REON.bsky.social')).toBe('reon.bsky.social');
    expect(blueskyAccountInput('https://bsky.app/profile/vanity.box')).toBe('vanity.box');
    expect(blueskyAccountInput('did:plc:abcdefghijklmnopqrstuvwx')).toBe('did:plc:abcdefghijklmnopqrstuvwx');
    // The value exactly as Bluesky's DNS panel shows it.
    expect(blueskyAccountInput('did=did:plc:rgyq6z5iqnvo444okqjqhuyb')).toBe('did:plc:rgyq6z5iqnvo444okqjqhuyb');
    expect(blueskyAccountInput(' "did=did:plc:rgyq6z5iqnvo444okqjqhuyb" ')).toBe('did:plc:rgyq6z5iqnvo444okqjqhuyb');
    // A zero typed for the letter o is not an account ID and must never be saved.
    expect(blueskyAccountInput('did=did:plc:rgyq6z5iqnv0444okqjqhuyb')).toBeNull();
    expect(blueskyAccountInput('https://example.com/profile/vanity.box')).toBeNull();
  });
});


describe('Vanity Bluesky public reads', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('keeps collection pagination so later owned names can be selected', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ data: [{ domain: 'mrs.vanity', meta: { owner: wallet } }], meta: { pagination: { hasMore: true, cursor: 'mrs.vanity' } } }));
    vi.stubGlobal('fetch', fetcher);
    expect(await fetchVanityNamePage(wallet, 'maleek.vanity')).toEqual({ names: ['mrs.vanity'], cursor: 'mrs.vanity' });
    expect(String(fetcher.mock.calls[0]?.[0])).toContain('cursor=maleek.vanity');
    expect(fetcher.mock.calls[0]?.[1]).toMatchObject({ cache: 'no-store' });
  });
  it('does not report old HTML or an unavailable worker as enabled', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>Profile</html>')));
    expect(await fetchHandleStatus('mrs.vanity')).toEqual({ enabled: false, did: null });
  });
  it('resolves the existing Bluesky account rather than creating a new account', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ did: 'did:plc:abcdefghijklmnopqrstuvwx' })));
    expect(await resolveBlueskyAccount('vanity.box')).toBe('did:plc:abcdefghijklmnopqrstuvwx');
  });
});
