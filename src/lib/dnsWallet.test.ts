import { afterEach, describe, expect, it, vi } from 'vitest';
import { canSignForDns, dnsWalletAddress, fetchDnsLinkedWallet } from './dnsWallet';

const holder = `0x${'ab'.repeat(20)}`;
const other = `0x${'cd'.repeat(20)}`;
const iota = `0x${'12'.repeat(32)}`;
afterEach(() => vi.unstubAllGlobals());
describe('DNS wallet detection', () => {
  it('uses the passkey-linked holder even when Ethereum is disconnected or connected to another wallet', () => {
    expect(dnsWalletAddress(true, holder, null)).toBe(holder);
    expect(dnsWalletAddress(true, holder, other)).toBe(holder);
  });
  it('never uses an unrelated Ethereum wallet when the IOTA session has no link', () => {
    expect(dnsWalletAddress(true, null, other)).toBeNull();
    expect(dnsWalletAddress(true, iota, other)).toBeNull();
  });
  it('uses the connected Ethereum wallet for standalone sessions', () => {
    expect(dnsWalletAddress(false, holder, other)).toBe(other);
  });
  it('requires the actual holder wallet to sign, not just its stored link', () => {
    expect(canSignForDns(holder, null)).toBe(false);
    expect(canSignForDns(holder, other)).toBe(false);
    expect(canSignForDns(holder, holder.toUpperCase().replace('0X', '0x'))).toBe(true);
  });
  it('looks up the active IOTA wallet and sends a serialized body', async () => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ success: true, evmAddress: holder }));
    vi.stubGlobal('fetch', fetcher);
    expect(await fetchDnsLinkedWallet(iota, 'https://example.test', 'public-key')).toBe(holder);
    expect(fetcher.mock.calls[0]?.[1].body).toBe(JSON.stringify({ iotaName: iota }));
  });
  it('rejects unavailable or invalid links rather than claiming a wallet is connected', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ success: true, evmAddress: iota })));
    expect(await fetchDnsLinkedWallet(iota, 'https://example.test', 'public-key')).toBeNull();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })));
    await expect(fetchDnsLinkedWallet(iota, 'https://example.test', 'public-key')).rejects.toThrow('could not be checked');
  });
});