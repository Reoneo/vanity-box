import { describe, it, expect } from 'bun:test';
import { firstOwnedUdName, preferredOwnedUdName, walletNamePending } from './linkedProfile.ts';

describe('linked wallet display identity', () => {
  it('uses the first owned UD domain, Mrs.Vanity, rather than an unrelated NFT', () => {
    expect(firstOwnedUdName([
      { name: 'other.eth', collection: 'ENS' },
      { name: 'Mrs.Vanity', collection: 'Unstoppable Domains' },
      { name: 'second.vanity', collection: 'Unstoppable Domains' },
    ])).toBe('mrs.vanity');
  });
  it('recognizes UD ownership by its NFT contract', () => {
    expect(firstOwnedUdName([{ name: 'Mrs.Vanity', contract: '0xa9a6a3626993d487d2dbda3173cf58ca1a9d9e9f' }])).toBe('mrs.vanity');
  });
  it('does not invent a domain when no owned UD NFT exists', () => {
    expect(firstOwnedUdName([{ name: 'Mrs.Vanity', collection: 'Unrelated' }])).toBeNull();
  });
  it('shows the chosen primary name when the wallet holds it', () => {
    const nfts = [{ name: 'Mrs.Vanity', collection: 'Unstoppable Domains' }, { name: 'second.vanity', collection: 'Unstoppable Domains' }];
    expect(preferredOwnedUdName(nfts, 'Second.Vanity')).toBe('second.vanity');
  });
  it('falls back to the first owned name when the primary is unset or no longer held', () => {
    const nfts = [{ name: 'Mrs.Vanity', collection: 'Unstoppable Domains' }];
    expect(preferredOwnedUdName(nfts, 'sold.vanity')).toBe('mrs.vanity');
    expect(preferredOwnedUdName(nfts, null)).toBe('mrs.vanity');
    expect(preferredOwnedUdName([], 'sold.vanity')).toBeNull();
  });
});

describe('wallet profile reveal', () => {
  const ready = {
    query: '0x' + 'a'.repeat(64), resolvingWallet: false, loadingProfile: false,
    linkedWallet: '0x' + 'b'.repeat(40), completedWallet: '0x' + 'b'.repeat(40),
    ownedName: 'mr.vanity', displayedName: 'mr.vanity',
  };
  it('never reveals a temporary wallet name before Mr.Vanity is selected', () => {
    expect(walletNamePending({ ...ready, resolvingWallet: true })).toBe(true);
    expect(walletNamePending({ ...ready, loadingProfile: true })).toBe(true);
    expect(walletNamePending({ ...ready, completedWallet: null })).toBe(true);
    expect(walletNamePending({ ...ready, displayedName: null })).toBe(true);
    expect(walletNamePending(ready)).toBe(false);
  });
  it('reveals wallets without owned names after the lookup finishes', () => {
    expect(walletNamePending({ ...ready, ownedName: null, displayedName: null })).toBe(false);
    expect(walletNamePending({ ...ready, linkedWallet: null, completedWallet: null, ownedName: null, displayedName: null })).toBe(false);
  });
  it('does not hold named profiles for a raw-wallet lookup', () => {
    expect(walletNamePending({ ...ready, query: 'mr.vanity', completedWallet: null, loadingProfile: true })).toBe(false);
  });
});
