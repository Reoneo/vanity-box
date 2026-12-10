import { profileNameFromPath } from "@/lib/profileShare";

/**
 * Which profile was open at each step of this visit, so the dock can offer
 * "back" only when the step before the current profile was another profile
 * (a commenter tapped, or a search made while a profile was open).
 */
const steps = new Map<number, string | null>();

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** Records the page open at this history step. A replaced address overwrites the step. */
export function recordStep(index: number, pathname: string): void {
  steps.set(index, profileNameFromPath(pathname));
  // Going somewhere new from an earlier step discards the steps after it.
  for (const key of steps.keys()) if (key > index) steps.delete(key);
}

/** The profile one step back, or null when that step was not a different profile. */
export function previousProfile(index: number, pathname: string): string | null {
  const current = profileNameFromPath(pathname);
  const previous = steps.get(index - 1) ?? null;
  if (!current || !previous || same(current, previous)) return null;
  return previous;
}

export function resetTrail(): void {
  steps.clear();
}
