// Several wallet libraries expect Node's global Buffer. Installed before any of them load
// (replaces the build-time polyfill plugin, which the dev bundler cannot resolve).
import { Buffer } from "buffer/index.js";

const scope = globalThis as unknown as { Buffer?: unknown };
if (!scope.Buffer) scope.Buffer = Buffer;
