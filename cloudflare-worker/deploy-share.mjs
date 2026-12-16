// Bundles share-preview-entry.js and uploads it as the `vanity-box-share` worker.
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the environment.
import { readFileSync } from "node:fs";

const built = await Bun.build({
  entrypoints: ["./share-preview-entry.js"],
  target: "browser",
  format: "esm",
  minify: true,
  external: ["*.wasm"],
});
if (!built.success) throw new Error(built.logs.join("\n"));
const [output] = built.outputs;
const code = (await output.text())
  .replace(/["']@resvg\/resvg-wasm\/index_bg\.wasm["']/, '"./resvg.wasm"')
  .replace(/["']@jsquash\/webp\/codec\/dec\/webp_dec\.wasm["']/, '"./webp_dec.wasm"');
if (!code.includes('"./resvg.wasm"') || !code.includes('"./webp_dec.wasm"')) throw new Error("A wasm import was not rewritten");

const form = new FormData();
form.set("metadata", JSON.stringify({
  main_module: "worker.js",
  compatibility_date: "2025-01-01",
  compatibility_flags: ["nodejs_compat"],
}));
form.set("worker.js", new Blob([code], { type: "application/javascript+module" }), "worker.js");
form.set("webp_dec.wasm", new Blob([readFileSync("node_modules/@jsquash/webp/codec/dec/webp_dec.wasm")], { type: "application/wasm" }), "webp_dec.wasm");
form.set("resvg.wasm", new Blob([readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm")], { type: "application/wasm" }), "resvg.wasm");

const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID } = process.env;
const response = await fetch(
  `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/scripts/vanity-box-share`,
  { method: "PUT", headers: { authorization: `Bearer ${CLOUDFLARE_API_TOKEN}` }, body: form },
);
const result = await response.json();
console.log(response.status, result.success, JSON.stringify(result.errors));
if (!result.success) process.exit(1);
