import { HANDLE_API, isDid } from './blueskyHandle';
import { ownedVanityNames, blueskyAccountInput, type VanityNamePage } from './vanityBluesky';

export async function fetchVanityNamePage(address: string, cursor: string | null, signal?: AbortSignal): Promise<VanityNamePage> {
  if (!/^0x[0-9a-f]{40}$/i.test(address)) throw new Error('Connect the Ethereum wallet that holds your .vanity names.');
  const url = new URL(`https://api.unstoppabledomains.com/profile/user/${address.toLowerCase()}/domains`);
  url.searchParams.set('take', '100');
  if (cursor) url.searchParams.set('cursor', cursor);
  const response = await fetch(url, { cache: 'no-store', signal: signal ?? AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Your domain collection could not be loaded. Try again.');
  const page = await response.json();
  const next = page?.meta?.pagination;
  return { names: ownedVanityNames(page?.data, address), cursor: next?.hasMore && typeof next.cursor === 'string' && next.cursor !== cursor ? next.cursor : null };
}

export async function resolveBlueskyAccount(input: string): Promise<string> {
  const account = blueskyAccountInput(input);
  if (!account) throw new Error('That value is not a Bluesky account. Copy it from Bluesky instead of typing it (it never contains 0, 1, 8 or 9), or enter your current handle.');
  if (isDid(account)) {
    // A mistyped value would verify nobody: make sure the account exists.
    if (account.startsWith('did:plc:')) {
      const found = await fetch(`https://plc.directory/${account}`, { signal: AbortSignal.timeout(10000) }).then((r) => r.status, () => 0);
      if (found === 404) throw new Error('No Bluesky account has that value. Copy it from Bluesky instead of typing it, or enter your current handle.');
    }
    return account;
  }
  const url = new URL('https://public.api.bsky.app/xrpc/com.atproto.identity.resolveHandle');
  url.searchParams.set('handle', account);
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  const body = await response.json().catch(() => null);
  if (!response.ok || !isDid(body?.did)) throw new Error('That Bluesky account was not found. Check your current handle.');
  return body.did as string;
}

export interface HandleStatus { enabled: boolean; did: string | null }

/** Fail closed: the old worker must never be mistaken for a functioning link service. */
export async function fetchHandleStatus(name: string | null): Promise<HandleStatus> {
  const path = name ? `/handle/${encodeURIComponent(name)}` : '/status';
  try {
    const response = await fetch(`${HANDLE_API}${path}`, { signal: AbortSignal.timeout(10000) });
    const body = await response.json();
    return { enabled: response.ok && body?.ok === true && body?.enabled === true, did: isDid(body?.did) ? body.did : null };
  } catch { return { enabled: false, did: null }; }
}

export async function verifyHandle(handle: string, did: string): Promise<boolean> {
  const response = await fetch(`https://${handle}/.well-known/atproto-did`, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  return response.ok && (await response.text()).trim() === did;
}

