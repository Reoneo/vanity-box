/**
 * The connected wallet keeps its primary .vanity name on this device, so the dock's Profile
 * button can open that name straight away instead of resolving the wallet address first.
 */
const WALLET = /^0x[a-f0-9]{64}$/;
const VANITY = /^[a-z0-9-]+\.vanity$/;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const keyFor = (wallet: string) => `vanity_primary_name:${wallet.trim().toLowerCase()}`;

function browserStore(): Store | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

/** The stored primary .vanity name for an IOTA wallet, or null. */
export function storedPrimaryName(wallet: string | null | undefined, store: Store | null = browserStore()): string | null {
  const w = String(wallet || '').trim().toLowerCase();
  if (!store || !WALLET.test(w)) return null;
  try {
    const name = String(store.getItem(keyFor(w)) || '').trim().toLowerCase();
    return VANITY.test(name) ? name : null;
  } catch { return null; }
}

/** Remember a .vanity name for the wallet; anything that is not a .vanity name clears it. */
export function rememberPrimaryName(wallet: string | null | undefined, name: string | null | undefined, store: Store | null = browserStore()): void {
  const w = String(wallet || '').trim().toLowerCase();
  if (!store || !WALLET.test(w)) return;
  const n = String(name || '').trim().toLowerCase();
  try {
    if (VANITY.test(n)) store.setItem(keyFor(w), n);
    else store.removeItem(keyFor(w));
  } catch { /* storage full or blocked: fall back to the wallet lookup */ }
}

/** What the dock's Profile button opens: the stored .vanity name, else the wallet address. */
export function profileEntryFor(wallet: string, store: Store | null = browserStore()): string {
  return storedPrimaryName(wallet, store) || wallet;
}
