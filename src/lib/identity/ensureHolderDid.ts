// Creates a wallet's identifier (holder DID) without asking: once per wallet,
// stored in the same encrypted vault the Link tab reads.
import { callEdge } from '@/lib/supaInvoke';
import { loadVaultFromStorage, saveVaultToStorage } from '@/lib/identity/vault';

export const vaultKeyFor = (walletAddress: string) => `vault-key-${walletAddress}`;

const inFlight = new Map<string, Promise<string>>();

/** The wallet's identifier: the stored one when there is one, otherwise a new one that is then stored. */
export function ensureHolderDid(walletAddress: string, vaultKey: string = vaultKeyFor(walletAddress)): Promise<string> {
  const running = inFlight.get(vaultKey);
  if (running) return running;
  const task = (async () => {
    const vault = await loadVaultFromStorage(vaultKey).catch(() => null);
    if (vault?.holderDid) return vault.holderDid;
    const response = await callEdge<{ holderDid?: string }>('identity-holder-create-did', { walletAddress });
    const holderDid = response?.holderDid;
    if (!holderDid) throw new Error('Could not set up wallet linking');
    await saveVaultToStorage(holderDid, vault?.vcList ?? [], vault?.issuerDid ?? null, vault?.lastVerification ?? null, vaultKey);
    return holderDid;
  })().finally(() => inFlight.delete(vaultKey));
  inFlight.set(vaultKey, task);
  return task;
}
