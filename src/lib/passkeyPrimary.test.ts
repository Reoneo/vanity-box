import { describe, expect, it } from 'vitest';
import { profileEntryFor, rememberPrimaryName, storedPrimaryName } from './passkeyPrimary';

const wallet = '0x' + 'ab'.repeat(32);
function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('passkey primary .vanity name', () => {
  it('opens the stored .vanity name instead of the wallet address', () => {
    const s = memory();
    rememberPrimaryName(wallet, 'Mr.Vanity', s);
    expect(profileEntryFor(wallet, s)).toBe('mr.vanity');
  });
  it('falls back to the wallet address when no .vanity name is stored', () => {
    expect(profileEntryFor(wallet, memory())).toBe(wallet);
  });
  it('never stores a name that is not .vanity, and clearing removes it', () => {
    const s = memory();
    rememberPrimaryName(wallet, 'someone.eth', s);
    expect(storedPrimaryName(wallet, s)).toBeNull();
    rememberPrimaryName(wallet, 'mr.vanity', s);
    rememberPrimaryName(wallet, '', s);
    expect(profileEntryFor(wallet, s)).toBe(wallet);
  });
  it('keeps names per wallet', () => {
    const s = memory();
    rememberPrimaryName(wallet, 'mr.vanity', s);
    expect(storedPrimaryName('0x' + 'cd'.repeat(32), s)).toBeNull();
  });
});
