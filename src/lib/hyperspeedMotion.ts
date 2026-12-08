export const HYPERSPEED_BRAKE_SECONDS = 0.45;

/** Brake quickly, then freeze the entire scene, including camera easing. */
export const hyperspeedMotionDelta = (
  seconds: number,
  paused: boolean,
  brakingElapsed = HYPERSPEED_BRAKE_SECONDS
) => {
  const progress = Math.min(1, Math.max(0, brakingElapsed / HYPERSPEED_BRAKE_SECONDS));
  const speed = paused ? (1 - progress) ** 2 : 1;
  return Math.min(0.05, Math.max(0.001, seconds)) * speed;
};