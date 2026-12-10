import { namehash } from 'viem';

/**
 * Hyperliquid Names (.hl) — https://hyperliquid-names.gitbook.io/hyperliquid-names/dapp-integration/dapp-integration
 * The key below is the public integration key HL Names publishes in its docs; it is not a secret.
 */
const HLN_API_BASE = 'https://api.hlnames.xyz';
const HLN_PUBLIC_API_KEY = 'NILB2EY-R4LUDOA-WN5G5JQ-KHAQOLA';

const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const isUsableEvmAddress = (value: unknown): value is string =>
  typeof value === 'string' && /^0x[a-fA-F0-9]{40}$/.test(value.trim()) && value.trim().toLowerCase() !== ZERO_ADDRESS;

export const isHlName = (value: string): boolean => /^[^\s.]+\.hl$/i.test((value || '').trim());

export interface HlFullRecord {
  name?: { owner?: string; controller?: string; resolved?: string; name?: string; expiry?: string };
  data?: { records?: Record<string, unknown>; chainAddresses?: Record<string, string> };
}

const toMediaUrl = (value?: string | null): string | null => {
  const raw = (value || '').trim();
  if (!raw) return null;
  if (raw.startsWith('ipfs://ipfs/')) return `https://ipfs.io/ipfs/${raw.slice('ipfs://ipfs/'.length)}`;
  if (raw.startsWith('ipfs://')) return `https://ipfs.io/ipfs/${raw.slice('ipfs://'.length)}`;
  if (raw.startsWith('ar://')) return `https://arweave.net/${raw.slice('ar://'.length)}`;
  return raw;
};

const isUrl = (value: string) => /^https?:\/\//i.test(value);
const handleFromUrl = (value: string): string => {
  try {
    const segments = new URL(value).pathname.split('/').filter(Boolean);
    return (segments[segments.length - 1] || value).replace(/^@/, '');
  } catch {
    return value;
  }
};

// Record key (lowercase) -> [platform, profile URL builder for a bare handle]
const SOCIAL_RECORDS: Array<[string[], string, (handle: string) => string]> = [
  [['twitter', 'x', 'com.twitter'], 'twitter', (h) => `https://x.com/${h}`],
  [['github', 'com.github'], 'github', (h) => `https://github.com/${h}`],
  [['telegram', 'org.telegram'], 'telegram', (h) => `https://t.me/${h}`],
  [['instagram'], 'instagram', (h) => `https://instagram.com/${h}`],
  [['youtube'], 'youtube', (h) => `https://youtube.com/@${h}`],
  [['linkedin'], 'linkedin', (h) => `https://linkedin.com/in/${h}`],
  [['reddit'], 'reddit', (h) => `https://reddit.com/user/${h}`],
  [['farcaster'], 'farcaster', (h) => `https://farcaster.xyz/${h}`],
  [['tiktok'], 'tiktok', (h) => `https://tiktok.com/@${h}`],
];

/**
 * Map an HL Names full record to the app's profile shape.
 * Records are a free-form, user-controlled map, so keys are matched case-insensitively.
 * Returns null when the name has no usable wallet behind it.
 */
export function mapHlRecordToProfile(domain: string, record: HlFullRecord | null | undefined) {
  if (!record?.name) return null;
  const address = [record.name.resolved, record.name.owner].find(isUsableEvmAddress)?.trim() || null;
  if (!address) return null;

  const records: Record<string, string> = {};
  for (const [key, value] of Object.entries(record.data?.records || {})) {
    if (typeof value === 'string' && value.trim()) records[key.trim().toLowerCase()] = value.trim();
  }
  const pick = (...keys: string[]) => keys.map((k) => records[k]).find(Boolean) || null;

  const links: Record<string, any> = {};
  for (const [keys, platform, build] of SOCIAL_RECORDS) {
    const value = pick(...keys);
    if (!value) continue;
    const handle = (isUrl(value) ? handleFromUrl(value) : value).replace(/^@/, '');
    links[platform] = { link: isUrl(value) ? value : build(handle), handle };
  }
  const discord = pick('discord', 'com.discord');
  if (discord) links["discord"] = { link: discord, handle: discord };

  const website = pick('website', 'url', 'redirect');
  if (website) links["website"] = { link: isUrl(website) ? website : `https://${website}` };

  const identity = (record.name.name || domain).toLowerCase();
  return {
    address,
    identity,
    platform: 'hyperliquid',
    displayName: pick('name', 'display name', 'displayname') || identity,
    avatar: toMediaUrl(pick('avatar')),
    description: pick('bio', 'description'),
    header: toMediaUrl(pick('header', 'banner', 'cover')),
    website: links["website"]?.link || null,
    url: links["website"]?.link || null,
    links,
    hlDomain: identity,
    location: pick('location'),
    email: pick('email'),
  };
}

/** Resolve a .hl name to its full profile. Returns null when the name is not registered. */
export async function fetchHlProfile(domain: string, timeoutMs = 10000) {
  const normalized = (domain || '').trim().toLowerCase();
  if (!isHlName(normalized)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // .hl uses the standard namehash, so the record is one request away.
    const res = await fetch(`${HLN_API_BASE}/records/full_record/${namehash(normalized)}`, {
      headers: { 'X-API-Key': HLN_PUBLIC_API_KEY },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return mapHlRecordToProfile(normalized, await res.json());
  } catch (err: any) {
    console.error('❌ HL Names resolve failed:', err?.message || err);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
