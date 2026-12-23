import { frameColor } from './profileFrame';

const IOTA_KEY = /^(0x[a-f0-9]{64}|[a-z0-9-]+(\.[a-z0-9-]+)*\.iota)$/;
const EVM = /^0x[a-f0-9]{40}$/;

export interface FrameRow { iota_name?: string | null; frame_color?: string | null }

/** The first saved colour in the given order of preference (own profile first, then the owner's other profiles). */
export function pickFrame(order: string[], rows: FrameRow[]): string | null {
  for (const key of order) {
    const colour = frameColor(rows.find((row) => String(row.iota_name || '').toLowerCase() === key)?.frame_color);
    if (colour) return colour;
  }
  return null;
}

/**
 * Looks up a profile's chosen colour straight from the saved-profile table, which answers far
 * faster than reading the profile document itself. `names` are the profile's own saved keys;
 * `evmAddresses` find the same owner's other saved profiles, so a name the owner holds shows
 * the colour they picked on their wallet profile. Never throws and never waits longer than `limitMs`.
 */
export async function savedFrameColor(
  db: { from: (table: string) => any },
  input: { names?: Array<string | null | undefined>; evmAddresses?: Array<string | null | undefined> },
  limitMs = 1500,
): Promise<string | null> {
  const clean = (list: Array<string | null | undefined> | undefined, shape: RegExp) =>
    [...new Set((list ?? []).map((v) => String(v || '').trim().toLowerCase()).filter((v) => shape.test(v)))];
  const names = clean(input.names, IOTA_KEY);
  const wallets = clean(input.evmAddresses, EVM);
  if (!names.length && !wallets.length) return null;
  const lookup = (async () => {
    const order = [...names];
    if (wallets.length) {
      const { data } = await db.from('iota_cross_chain_profiles').select('iota_name, updated_at')
        .in('evm_address', wallets).order('updated_at', { ascending: false }).limit(8);
      for (const row of (data ?? []) as Array<{ iota_name?: string | null }>) {
        const key = String(row.iota_name || '').toLowerCase();
        if (IOTA_KEY.test(key) && !order.includes(key)) order.push(key);
      }
    }
    if (!order.length) return null;
    const { data } = await db.from('profile_notarizations').select('iota_name, frame_color').in('iota_name', order);
    return pickFrame(order, (data ?? []) as FrameRow[]);
  })().catch(() => null);
  return Promise.race([lookup, new Promise<null>((done) => setTimeout(() => done(null), limitMs))]);
}
