// Bundles share-preview-entry.js and uploads it as the `vanity-box-share` worker.
// Needs CLOUDFLARE_ACCOUNT_ID plus either CLOUDFLARE_API_TOKEN, or the linked
// Cloudflare connection (LOVABLE_API_KEY and CLOUDFLARE_API_KEY) in the environment.
// Also binds the Bluesky handle store and keeps the name-address check routed here.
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

const { CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, LOVABLE_API_KEY, CLOUDFLARE_API_KEY } = process.env;
if (!CLOUDFLARE_ACCOUNT_ID) throw new Error("CLOUDFLARE_ACCOUNT_ID is missing");
const direct = Boolean(CLOUDFLARE_API_TOKEN);
if (!direct && !(LOVABLE_API_KEY && CLOUDFLARE_API_KEY)) throw new Error("No Cloudflare credentials in the environment");
const API = direct ? "https://api.cloudflare.com/client/v4" : "https://connector-gateway.lovable.dev/cloudflare/client/v4";
const auth = direct
  ? { authorization: `Bearer ${CLOUDFLARE_API_TOKEN}` }
  : { authorization: `Bearer ${LOVABLE_API_KEY}`, "x-connection-api-key": CLOUDFLARE_API_KEY };
const api = async (path, init = {}) => {
  const response = await fetch(`${API}${path}`, { ...init, headers: { ...auth, ...init.headers } });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) throw new Error(`${init.method ?? "GET"} ${path} failed [${response.status}]: ${JSON.stringify(body?.errors ?? body)}`);
  return body.result;
};

const SCRIPT = "vanity-box-share";
/** The handle store's class is created once; later uploads must not repeat it. */
const STORE_TAG = "handles-v1";
const scripts = await api(`/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/scripts`);
const current = scripts.find((script) => script.id === SCRIPT);

const form = new FormData();
form.set("metadata", JSON.stringify({
  main_module: "worker.js",
  compatibility_date: "2025-01-01",
  compatibility_flags: ["nodejs_compat"],
  // SQLite-backed, so it runs on the Workers Free plan.
  bindings: [{ type: "durable_object_namespace", name: "HANDLES", class_name: "HandleStore" }],
  ...(current?.migration_tag === STORE_TAG ? {} : { migrations: { new_tag: STORE_TAG, new_sqlite_classes: ["HandleStore"] } }),
}));
form.set("worker.js", new Blob([code], { type: "application/javascript+module" }), "worker.js");
form.set("webp_dec.wasm", new Blob([readFileSync("node_modules/@jsquash/webp/codec/dec/webp_dec.wasm")], { type: "application/wasm" }), "webp_dec.wasm");
form.set("resvg.wasm", new Blob([readFileSync("node_modules/@resvg/resvg-wasm/index_bg.wasm")], { type: "application/wasm" }), "resvg.wasm");

await api(`/accounts/${CLOUDFLARE_ACCOUNT_ID}/workers/scripts/${SCRIPT}`, { method: "PUT", body: form });
console.log("uploaded", SCRIPT);

// Bluesky's check on <name>.vanity.box must reach this worker, ahead of the
// wildcard that forwards every other name address to its profile.
const DID_ROUTE = "*.vanity.box/.well-known/atproto-did";
const [zone] = await api("/zones?name=vanity.box");
const routes = await api(`/zones/${zone.id}/workers/routes`);
const route = routes.find((entry) => entry.pattern === DID_ROUTE);
if (!route) {
  await api(`/zones/${zone.id}/workers/routes`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pattern: DID_ROUTE, script: SCRIPT }) });
  console.log("added route", DID_ROUTE);
} else if (route.script !== SCRIPT) {
  throw new Error(`${DID_ROUTE} is bound to ${route.script}; fix it by hand`);
}


// Name addresses use the same holder-approved store; www/id retain their
// more-specific routes, and Bluesky's .well-known path stays independent.
const NAME_ROUTE = '*.vanity.box/*';
const nameRoute = routes.find((entry) => entry.pattern === NAME_ROUTE);
if (!nameRoute) throw new Error('The existing wildcard name route was not found');
if (nameRoute.script !== SCRIPT) {
  if (nameRoute.script !== 'vanity-box-redirect') throw new Error('Unexpected wildcard name service; refusing to replace it');
  await api(`/zones/${zone.id}/workers/routes/${nameRoute.id}`, { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pattern: NAME_ROUTE, script: SCRIPT }) });
  console.log('updated name route', NAME_ROUTE);
}
