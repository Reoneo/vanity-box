import { describe, expect, it } from 'vitest';
import { showDockConnect } from './dockConnect';

describe('dock connect button', () => {
  it('shows while no wallet is connected', () => {
    expect(showDockConnect(undefined)).toBe(true);
    expect(showDockConnect('')).toBe(true);
  });
  it('is hidden once any wallet is connected', () => {
    expect(showDockConnect('0x' + 'ab'.repeat(32))).toBe(false);
    expect(showDockConnect('0x' + 'cd'.repeat(20))).toBe(false);
  });
});
