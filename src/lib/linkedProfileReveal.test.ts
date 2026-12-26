import { describe, expect, it } from 'vitest';
import { linkedDetailsPending, walletNamePending } from './linkedProfile';

const wallet = '0x' + 'a'.repeat(64);
const evm = '0x' + 'b'.repeat(40);
describe('fast linked profile reveal', () => {
  it('does not make Mr.Vanity wait for extra linked details', () => {
    expect(linkedDetailsPending({ query: 'mr.vanity', hasOverlay: true, hasProfile: false, loadingProfile: true })).toBe(false);
    expect(walletNamePending({ query: 'mr.vanity', resolvingWallet: true, loadingProfile: true, linkedWallet: evm, completedWallet: null, ownedName: null, displayedName: 'mr.vanity' })).toBe(false);
  });
  it('still waits for the final owned name on a raw wallet link', () => {
    const state = { query: wallet, resolvingWallet: false, loadingProfile: false, linkedWallet: evm, completedWallet: evm, ownedName: 'mr.vanity', displayedName: null };
    expect(walletNamePending(state)).toBe(true);
    expect(walletNamePending({ ...state, displayedName: 'mr.vanity' })).toBe(false);
    expect(walletNamePending({ ...state, loadingProfile: true })).toBe(true);
  });
  it('retains fresh document loading for native IOTA profiles and completes on a missing document', () => {
    expect(linkedDetailsPending({ query: 'vanity.iota', hasOverlay: true, hasProfile: false, loadingProfile: true })).toBe(true);
    expect(linkedDetailsPending({ query: wallet, hasOverlay: true, hasProfile: false, loadingProfile: true })).toBe(true);
    expect(linkedDetailsPending({ query: wallet, hasOverlay: true, hasProfile: false, loadingProfile: false })).toBe(false);
  });
});
