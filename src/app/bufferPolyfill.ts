// Several wallet libraries expect Node's global Buffer. Installed before any of them load
// (replaces the build-time polyfill plugin, which the dev bundler cannot resolve).
import { Buffer } from "buffer/index.js";

// Called explicitly: package.json marks the app's modules as side-effect free, so a bare
// top-level assignment here is dropped from the published build.
export function installBuffer(): void {
  const scope = globalThis as unknown as { Buffer?: unknown };
  if (!scope.Buffer) scope.Buffer = Buffer;
}
