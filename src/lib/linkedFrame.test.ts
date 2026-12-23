import { describe, it, expect } from 'vitest';
import { pickFrame, savedFrameColor } from './linkedFrame';

const WALLET = '0x' + 'ab'.repeat(32);
const EVM = '0x' + 'cd'.repeat(20);

function db(links: any[], saved: any[], delay = 0) {
  const asked: string[] = [];
  const table = (name: string) => {
    const chain: any = {
      select: () => chain, order: () => chain, limit: () => chain,
      in: (_: string, values: string[]) => { asked.push(`${name}:${values.join(',')}`); return chain; },
      then: (ok: (v: any) => void) => setTimeout(() => ok({ data: name === 'iota_cross_chain_profiles' ? links : saved }), delay),
    };
    return chain;
  };
  return { from: table, asked };
}

describe('saved profile colour', () => {
  it("uses the profile's own colour before another of the owner's profiles", () => {
    const rows = [{ iota_name: 'vanity.iota', frame_color: '#111111' }, { iota_name: WALLET, frame_color: '#7ee8d8' }];
    expect(pickFrame([WALLET, 'vanity.iota'], rows)).toBe('#7ee8d8');
    expect(pickFrame(['vanity.iota', WALLET], rows)).toBe('#111111');
  });
  it("shows the owner's wallet-profile colour on a name whose own linked profile has none", async () => {
    const store = db([{ iota_name: 'vanity.iota' }, { iota_name: WALLET }], [{ iota_name: 'vanity.iota', frame_color: null }, { iota_name: WALLET, frame_color: '#7ee8d8' }]);
    expect(await savedFrameColor(store, { evmAddresses: [EVM.toUpperCase().replace('0X', '0x')] })).toBe('#7ee8d8');
    expect(store.asked[0]).toBe(`iota_cross_chain_profiles:${EVM}`);
  });
  it('keeps gold when nothing is saved, the value is malformed, or the input is not a profile key', async () => {
    expect(await savedFrameColor(db([], []), { names: [WALLET] })).toBeNull();
    expect(await savedFrameColor(db([], [{ iota_name: WALLET, frame_color: 'red;background:url(x)' }]), { names: [WALLET] })).toBeNull();
    const store = db([], []);
    expect(await savedFrameColor(store, { names: ['vitalik.eth'], evmAddresses: ['not-a-wallet'] })).toBeNull();
    expect(store.asked).toEqual([]);
  });
  it('never holds the profile back longer than its limit', async () => {
    expect(await savedFrameColor(db([], [{ iota_name: WALLET, frame_color: '#7ee8d8' }], 200), { names: [WALLET] }, 20)).toBeNull();
  });
});
