import { describe, expect, it } from 'vitest';
import { encodeQR } from 'qr';

describe('WalletConnect QR compatibility', () => {
  it('supports RainbowKit/Cuer borderless QR codes without a render crash', () => {
    const value = `wc:${'a'.repeat(64)}@2?relay-protocol=irn&symKey=${'b'.repeat(64)}`;
    const grid = encodeQR(value, 'raw', { border: 0, scale: 1 });
    expect(grid.length).toBeGreaterThan(7);
    expect(grid[0]?.slice(0, 7)).toEqual(Array(7).fill(true));
    expect(grid.every(row => row.length === grid.length)).toBe(true);
  });
});
