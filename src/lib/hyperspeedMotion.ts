/** Freeze the entire scene, including camera easing, when a lookup hits a roadblock. */
export const hyperspeedMotionDelta = (seconds: number, paused: boolean) =>
  paused ? 0 : Math.min(0.05, Math.max(0.001, seconds));