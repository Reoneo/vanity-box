import { beforeEach, describe, expect, it, vi } from 'vitest';

const callEdge = vi.fn();
vi.mock('@/lib/supaInvoke', () => ({ callEdge: (...args: unknown[]) => callEdge(...args) }));

import { ensureHolderDid, vaultKeyFor } from './ensureHolderDid';
import { loadVaultFromStorage } from './vault';

const wallet = `0x${'42'.repeat(32)}`;

describe('ensureHolderDid', () => {
  beforeEach(() => {
    localStorage.clear();
    callEdge.mockReset();
  });

  it('creates the identifier without being asked and stores it for the wallet', async () => {
    callEdge.mockResolvedValue({ holderDid: 'did:iota:abc' });
    await expect(ensureHolderDid(wallet)).resolves.toBe('did:iota:abc');
    expect(callEdge).toHaveBeenCalledWith('identity-holder-create-did', { walletAddress: wallet });
    const vault = await loadVaultFromStorage(vaultKeyFor(wallet));
    expect(vault?.holderDid).toBe('did:iota:abc');
  });

  it('keeps the existing identifier instead of creating a second one', async () => {
    callEdge.mockResolvedValue({ holderDid: 'did:iota:first' });
    await ensureHolderDid(wallet);
    callEdge.mockResolvedValue({ holderDid: 'did:iota:second' });
    await expect(ensureHolderDid(wallet)).resolves.toBe('did:iota:first');
    expect(callEdge).toHaveBeenCalledTimes(1);
  });

  it('creates only one identifier when asked twice at once', async () => {
    callEdge.mockResolvedValue({ holderDid: 'did:iota:once' });
    const [a, b] = await Promise.all([ensureHolderDid(wallet), ensureHolderDid(wallet)]);
    expect([a, b]).toEqual(['did:iota:once', 'did:iota:once']);
    expect(callEdge).toHaveBeenCalledTimes(1);
  });

  it('reports a failed setup so it can be retried', async () => {
    callEdge.mockRejectedValue(new Error('offline'));
    await expect(ensureHolderDid(wallet)).rejects.toThrow('offline');
    callEdge.mockResolvedValue({ holderDid: 'did:iota:retry' });
    await expect(ensureHolderDid(wallet)).resolves.toBe('did:iota:retry');
  });
});
