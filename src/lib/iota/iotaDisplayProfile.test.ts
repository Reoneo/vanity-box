import { describe, expect, it } from 'vitest';
import { makeIotaDisplayProfile } from './iotaDisplayProfile';

describe('IOTA profile heading', () => {
  it('never uses the full wallet address as a display name', () => {
    const identity = `0x${'12'.repeat(32)}`;
    const profile = makeIotaDisplayProfile({ base: {}, identity, iotaOnchainProfile: { links: [] } as any });
    expect(profile.displayName).toBeNull();
    expect(profile.identity).toBe(identity);
  });
  it('keeps a searched domain as its display name', () => {
    const profile = makeIotaDisplayProfile({ base: {}, identity: 'mr.vanity.iota', iotaOnchainProfile: { links: [] } as any });
    expect(profile.displayName).toBe('mr.vanity.iota');
  });
});