// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import path from "path";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Wallet libraries (WalletConnect above all) import Node's `events` and `buffer`. The server
// preset rewrites those names to `node:events` / `node:buffer` for every build, and the browser
// build then swaps them for an empty stand-in, which only fails at runtime on the published site
// ("EventEmitter is not a constructor"). Point the browser build at the npm versions instead.
const eventsForBrowser = path.resolve(__dirname, "node_modules/events/events.js");
const bufferForBrowser = path.resolve(__dirname, "node_modules/buffer/index.js");
const stringDecoderForBrowser = path.resolve(__dirname, "node_modules/string_decoder/lib/string_decoder.js");
const browserNodeModules: Record<string, string> = {
  events: eventsForBrowser,
  "node:events": eventsForBrowser,
  buffer: bufferForBrowser,
  "node:buffer": bufferForBrowser,
  // Used by the MetaMask connector's streams when one is given a text encoding.
  string_decoder: stringDecoderForBrowser,
  "node:string_decoder": stringDecoderForBrowser,
};
const browserNodeModulesPlugin = {
  name: "vanity-browser-node-modules",
  enforce: "pre" as const,
  apply: "build" as const,
  applyToEnvironment: (environment: { name: string }) => environment.name === "client",
  resolveId(source: string) {
    return browserNodeModules[source] ?? null;
  },
};

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  vite: {
    plugins: [browserNodeModulesPlugin],
    resolve: {
      alias: {
        // ---- Build shims ----
        graz: path.resolve(__dirname, "./src/shims/graz.ts"),
        aptos: path.resolve(__dirname, "./src/shims/aptos.ts"),
        "@mizuwallet-sdk/core": path.resolve(__dirname, "./src/shims/mizuwallet-core.ts"),
        "@telegram-apps/bridge": path.resolve(__dirname, "./src/shims/telegram-apps-bridge.ts"),
      },
      // Prevent duplicate instances from @iota/dapp-kit and @tanstack/react-query
      dedupe: ["@tanstack/react-query"],
    },
    optimizeDeps: { include: ["@tanstack/react-query", "@iota/dapp-kit"] },
  },
});
