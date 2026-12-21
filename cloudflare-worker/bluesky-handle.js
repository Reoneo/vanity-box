/**
 * Bluesky handles for .vanity names, part of the `vanity-box-share` worker.
 *
 *   GET  https://<name>.vanity.box/.well-known/atproto-did  the check Bluesky makes
 *   GET  https://id.vanity.box/bluesky/handle/<name>        what a name points at
 *   POST https://id.vanity.box/bluesky/link                 link or remove, signed
 *
 * The name-to-account links live in this worker's own store (HandleStore), not
 * in DNS: the zone is at its record limit. A link is accepted only when the
 * wallet that signed it holds the name on Polygon at that moment.
 */
import { createPublicClient, fallback, http, isAddress, namehash, verifyMessage } from "viem";
import { polygon } from "viem/chains";
import { handleFor, isDid, labelFromHost, linkMessage, vanityLabel, LINK_WINDOW_MS } from "../src/lib/blueskyHandle.ts";

/** vanity.box itself is a Bluesky handle too. */
const APEX_DID = "did:plc:bqycbmr2vb3cx5r7i5nr46fl";
/** Unstoppable Domains registry on Polygon, where .vanity names live. */
const UNS_REGISTRY = "0xa9a6A3626993D487d2Dbda3173cf58cA1a9D9e9f";
const OWNER_OF = [{ name: "ownerOf", type: "function", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "address" }] }];
const RPCS = ["https://polygon-bor-rpc.publicnode.com", "https://polygon.drpc.org", "https://1rpc.io/matic"];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };

const polygonClient = () =>
  createPublicClient({ chain: polygon, transport: fallback(RPCS.map((url) => http(url, { timeout: 8000 }))) });

const chain = {
  /** The wallet holding <label>.vanity, lower case, or null when nobody does. */
  async ownerOf(label) {
    try {
      const owner = await polygonClient().readContract({
        address: UNS_REGISTRY, abi: OWNER_OF, functionName: "ownerOf", args: [BigInt(namehash(`${label}.vanity`))],
      });
      return String(owner).toLowerCase();
    } catch (error) {
      // The registry rejects the call for a name that does not exist.
      if (/revert|nonexistent/i.test(String(error?.shortMessage ?? error))) return null;
      throw error;
    }
  },
  async signed(address, message, signature) {
    if (await verifyMessage({ address, message, signature }).catch(() => false)) return true;
    // Smart-contract wallets cannot be checked without asking the chain.
    return polygonClient().verifyMessage({ address, message, signature }).catch(() => false);
  },
};

/** One store for every link: { did, owner, at } under the name's label. */
export class HandleStore {
  constructor(state) {
    this.storage = state.storage;
  }
  async fetch(request) {
    const label = new URL(request.url).searchParams.get("label") ?? "";
    if (request.method === "PUT") {
      const next = await request.json();
      const saved = await this.storage.get(label);
      if (saved && next.signedAt <= saved.signedAt) return Response.json({ error: "replayed" });
      // Keep a tombstone on removal so the old link cannot be replayed.
      await this.storage.put(label, next);
    }
    return Response.json((await this.storage.get(label)) ?? null);
  }
}

function store(env, label, init) {
  const stub = env.HANDLES.get(env.HANDLES.idFromName("links"));
  return stub.fetch(`https://store/?label=${encodeURIComponent(label)}`, init).then((r) => r.json());
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...CORS } });
const text = (body, status = 200) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", ...CORS } });

async function link(request, env, deps) {
  const raw = await request.text();
  if (raw.length > 8192) return json({ ok: false, error: "too_large" }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: "invalid_input" }, 400); }
  if (!body || typeof body !== "object" || !("did" in body)) return json({ ok: false, error: "invalid_input" }, 400);
  const label = vanityLabel(body?.name);
  const address = String(body?.address ?? "").toLowerCase();
  const did = body?.did == null || body.did === "" ? null : String(body.did);
  const issuedAt = String(body?.issuedAt ?? "");
  const signature = String(body?.signature ?? "");
  if (!label) return json({ ok: false, error: "invalid_name" }, 400);
  if (!isAddress(address)) return json({ ok: false, error: "invalid_wallet" }, 400);
  if (did !== null && !isDid(did)) return json({ ok: false, error: "invalid_account" }, 400);
  const signedAt = Date.parse(issuedAt);
  if (!Number.isFinite(signedAt) || Math.abs(Date.now() - signedAt) > LINK_WINDOW_MS) return json({ ok: false, error: "expired" }, 400);
  if (!/^0x[0-9a-fA-F]+$/.test(signature)) return json({ ok: false, error: "bad_signature" }, 401);

  if (!(await deps.signed(address, linkMessage({ label, did, address, issuedAt }), signature))) {
    return json({ ok: false, error: "bad_signature" }, 401);
  }
  let owner;
  try {
    owner = await deps.ownerOf(label);
  } catch (error) {
    console.error("owner lookup failed", String(error));
    return json({ ok: false, error: "owner_unavailable" }, 503);
  }
  if (owner !== address) return json({ ok: false, error: "not_owner" }, 403);

  const saved = await store(env, label, { method: "PUT", body: JSON.stringify({ did, owner: address, signedAt, at: new Date().toISOString() }) });
  if (saved?.error === "replayed") return json({ ok: false, error: "replayed" }, 409);
  return json({ ok: true, enabled: true, name: `${label}.vanity`, handle: handleFor(label), did });
}

/** Answers the Bluesky handle addresses; null for everything else. */
export async function blueskyRoute(request, env, deps = chain) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();

  if (url.pathname === "/.well-known/atproto-did" && request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") return text("Method not allowed", 405);
  if (url.pathname === "/.well-known/atproto-did") {
    if (host === "vanity.box" || host === "www.vanity.box") return text(APEX_DID);
    const label = labelFromHost(host);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    const saved = label && env?.HANDLES ? await store(env, label) : null;
    if (!saved?.did) return text("No Bluesky account is linked to this name", 404);
    // A transferred domain must not continue verifying its previous holder's account.
    try {
      if (await deps.ownerOf(label) !== saved.owner) return text("This name has changed holder", 404);
    } catch { return text("Name ownership cannot be verified right now", 503); }
    return text(request.method === "HEAD" ? null : saved.did);
  }

  if (host !== "id.vanity.box" || !url.pathname.startsWith("/bluesky/")) return null;
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  const segs = url.pathname.split("/").filter(Boolean);
  if (!env?.HANDLES) return json({ ok: true, enabled: false, did: null }, 503);
  if (request.method === "GET" && url.pathname === "/bluesky/status") return json({ ok: true, enabled: true });
  if (request.method === "GET" && segs.length === 3 && segs[1] === "handle") {
    const label = vanityLabel(decodeURIComponent(segs[2]));
    if (!label) return json({ ok: false, error: "invalid_name" }, 400);
    const saved = await store(env, label);
    return json({ ok: true, enabled: true, name: `${label}.vanity`, handle: handleFor(label), did: saved?.did ?? null });
  }
  if (request.method === "POST" && segs.length === 2 && segs[1] === "link") return link(request, env, deps);
  return json({ ok: false, error: "not_found" }, 404);
}
