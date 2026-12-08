import { describe, it, expect } from 'bun:test';
import { hyperspeedMotionDelta } from './hyperspeedMotion.ts';

describe('profile loading roadblock', () => {
  it('stops all scene movement on a failed lookup', () => {
    expect(hyperspeedMotionDelta(0.016, true)).toBe(0);
    expect(hyperspeedMotionDelta(2, true)).toBe(0);
  });
  it('resumes movement for a new lookup', () => {
    expect(hyperspeedMotionDelta(0.016, false)).toBe(0.016);
    expect(hyperspeedMotionDelta(2, false)).toBe(0.05);
  });
  it('brakes progressively to a complete stop within 450 milliseconds', () => {
    expect(hyperspeedMotionDelta(0.016, true, 0)).toBe(0.016);
    expect(hyperspeedMotionDelta(0.016, true, 0.225)).toBeCloseTo(0.004, 6);
    expect(hyperspeedMotionDelta(0.016, true, 0.45)).toBe(0);
    expect(hyperspeedMotionDelta(0.016, true, 1)).toBe(0);
    expect(hyperspeedMotionDelta(0.016, false, 1)).toBe(0.016);
  });
});