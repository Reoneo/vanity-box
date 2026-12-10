import type { FarcasterUser } from "@/types/farcaster";

/**
 * The vanity.box profile a Farcaster user opens: their .eth username when they
 * have one, otherwise their main verified wallet. Null when neither exists.
 */
export function farcasterProfileTarget(user: FarcasterUser | null | undefined): string | null {
  const username = String(user?.username ?? "").trim().toLowerCase();
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)*\.eth$/.test(username)) return username;
  const wallet =
    user?.verified_addresses?.primary?.eth_address ||
    user?.verified_addresses?.eth_addresses?.[0] ||
    user?.custody_address;
  return wallet && /^0x[a-fA-F0-9]{40}$/.test(wallet) ? wallet.toLowerCase() : null;
}
