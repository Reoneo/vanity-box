import { HANDLE_API, isDid, vanityLabel } from './blueskyHandle';
import type { PasskeyApproval } from './passkeyApproval';

export interface VanityNamePage { names: string[]; cursor: string | null }

/** Only names held by this wallet, and only names usable as web handles. */
export function ownedVanityNames(rows: unknown, address: string): string[] {
  if (!Array.isArray(rows)) return [];
  const names = rows.flatMap((row: any) => {
    const name = String(row?.domain ?? '').toLowerCase();
    return name.endsWith('.vanity') && vanityLabel(name) &&
      String(row?.meta?.owner ?? '').toLowerCase() === address.toLowerCase() ? [name] : [];
  });
  return [...new Set(names)];
}

export function blueskyAccountInput(input: string): string | null {
  // Bluesky shows the record value as did=did:plc:…, sometimes quoted.
  let value = input.trim().replace(/^["']+|["']+$/g, '').trim().replace(/^did=/i, '');
  if (isDid(value)) return value;
  if (/^https:\/\/(?:www\.)?bsky\.app\/profile\//i.test(value)) {
    try { value = decodeURIComponent(new URL(value).pathname.split('/')[2] ?? ''); } catch { return null; }
  }
  if (isDid(value)) return value;
  value = value.replace(/^@/, '').toLowerCase();
  return value.length <= 253 && /^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value) ? value : null;
}

const ERRORS: Record<string, string> = {
  not_owner: 'This wallet no longer holds that .vanity name. Refresh your collection.',
  bad_signature: 'The wallet signature could not be verified. Please sign again.',
  expired: 'The signature expired. Please sign again.',
  owner_unavailable: 'Polygon could not confirm ownership. Try again shortly.',
  invalid_account: 'The Bluesky account ID is invalid.',
  replayed: 'This signature has already been used. Please sign again.',
  bad_passkey: 'Your passkey could not approve this. Press Verify to try again, or approve with the wallet that holds the name.',
  not_linked: 'This passkey wallet is not linked to the wallet that holds that name.',
  link_unavailable: 'Your wallet link could not be checked. Try again shortly.',
};

export async function saveVanityHandle(input: { name: string; did: string | null; address: string; issuedAt: string } & ({ signature: string } | { passkey: PasskeyApproval } | { iota: { iotaAddress: string; signature: string } })): Promise<void> {
  const response = await fetch(`${HANDLE_API}/link`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(30000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body?.ok !== true) throw new Error(ERRORS[String(body?.error)] ?? 'The name could not be linked. Please try again.');
}
