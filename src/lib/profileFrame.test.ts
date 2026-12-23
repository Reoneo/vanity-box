import { describe, it, expect } from 'vitest';
import { frameColor, frameTones, FRAME_PALETTE } from './profileFrame';

describe('profile frame colour', () => {
  it('keeps the site gold when a profile has not chosen a colour', () => {
    expect(frameTones(null)).toEqual({ accent: '#D4AF37', light: '#F4E4BC', ink: '#000000', edgeInk: '#000000' });
    expect(frameTones('')).toMatchObject({ accent: '#D4AF37' });
  });
  it('ignores anything that is not a plain hex colour', () => {
    for (const bad of ['red', '#fff', 'url(x)', '#12345g', 'rgb(1,2,3);background:url(x)', 42, {}]) expect(frameColor(bad)).toBeNull();
  });
  it('uses the chosen colour and readable text on it', () => {
    const dark = frameTones('#20324D');
    expect(dark.accent).toBe('#20324d');
    expect(dark.edgeInk).toBe('#ffffff');
    expect(dark.ink).toBe('#000000');
    expect(frameTones('#fafafa').edgeInk).toBe('#000000');
  });
  it('offers eleven colour families of ten valid shades', () => {
    expect(FRAME_PALETTE).toHaveLength(11);
    for (const row of FRAME_PALETTE) { expect(row.shades).toHaveLength(10); for (const s of row.shades) expect(frameColor(s)).toBe(s); }
  });
});
