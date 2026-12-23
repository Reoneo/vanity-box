/**
 * Bluesky handles for .vanity names, part of the `vanity-box-share` worker.
 *
 *   GET  https://<name>.vanity.box/.well-known/atproto-did  the check Bluesky makes
 *   GET  https://id.vanity.box/bluesky/handle/<name>        what a name points at
 *   POST https://id.vanity.box/bluesky/link                 link or remove, signed
 *
 * The name-to-account links live in this worker's own store (HandleStore), not
 * in DNS: the zone is at its record limit. A link is accepted only when the
 * wallet that holds the name on Polygon at that moment approved it: with its
 * own signature, or the IOTA wallet it is linked to did (passkey or signature).
 */
import { createPublicClient, fallback, http, isAddress, namehash, verifyMessage } from "viem";
import { polygon } from "viem/chains";
import { p256 } from "@noble/curves/p256";
import { blake2b } from "@noble/hashes/blake2b";
import { sha256 } from "@noble/hashes/sha256";
import { verifyPersonalMessageSignature } from "@iota/iota-sdk/verify";
import { BACKEND_FN, BACKEND_KEY } from "./share-preview.js";
import { handleFor, isDid, labelFromHost, linkMessage, vanityLabel, LINK_WINDOW_MS, redirectTarget, redirectMessage, defaultNameRedirect } from "../src/lib/blueskyHandle.ts";

/** vanity.box itself is a Bluesky handle too. */
const APEX_DID = "did:plc:bqycbmr2vb3cx5r7i5nr46fl";
/** Unstoppable Domains registry on Polygon, where .vanity names live. */
const UNS_REGISTRY = "0xa9a6A3626993D487d2Dbda3173cf58cA1a9D9e9f";
const OWNER_OF = [{ name: "ownerOf", type: "function", stateMutability: "view", inputs: [{ name: "tokenId", type: "uint256" }], outputs: [{ type: "address" }] }];
const RPCS = ["https://polygon-bor-rpc.publicnode.com", "https://polygon.drpc.org", "https://1rpc.io/matic"];
const CORS = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };

const polygonClient = () =>
  createPublicClient({ chain: polygon, transport: fallback(RPCS.map((url) => http(url, { timeout: 8000 }))) });

/** True when the IOTA wallet `iotaAddress` signed exactly `message`. */
export async function iotaSigned(iotaAddress, message, signature) {
  try {
    const key = await verifyPersonalMessageSignature(new TextEncoder().encode(message), signature);
    return key.toIotaAddress().toLowerCase() === iotaAddress;
  } catch { return false; }
}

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
  iotaSigned,
  /** The Ethereum wallet an IOTA wallet's owner linked to it, lower case, or null. */
  async linkedWallet(iotaAddress) {
    const response = await fetch(`${BACKEND_FN}/get-iota-linked-evm`, {
      method: "POST",
      headers: { apikey: BACKEND_KEY, authorization: `Bearer ${BACKEND_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ iotaName: iotaAddress }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`linked wallet lookup failed [${response.status}]`);
    const body = await response.json();
    return body?.success === true && isAddress(String(body.evmAddress)) ? String(body.evmAddress).toLowerCase() : null;
  },
};

const fromB64u = (value) => Uint8Array.from(atob(String(value).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const toB64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const joined = (a, b) => { const out = new Uint8Array(a.length + b.length); out.set(a); out.set(b, a.length); return out; };
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/**
 * True when the passkey behind the IOTA passkey wallet `iotaAddress` approved
 * exactly `message`. Such a wallet's address is the hash of its passkey's
 * public key, so the key recovered from the approval proves the wallet without
 * any stored record. The approval must carry the message's hash as its
 * challenge and must have been confirmed on the device (fingerprint, face, PIN).
 */
export function passkeyApproved(credential, message, iotaAddress) {
  try {
    const clientData = fromB64u(credential.clientDataJSON);
    const authenticator = fromB64u(credential.authenticatorData);
    const client = JSON.parse(new TextDecoder().decode(clientData));
    if (client.type !== "webauthn.get") return false;
    if (client.challenge !== toB64u(sha256(new TextEncoder().encode(message)))) return false;
    if (authenticator.length < 37 || (authenticator[32] & 0x05) !== 0x05) return false;
    const digest = sha256(joined(authenticator, sha256(clientData)));
    const signature = p256.Signature.fromDER(fromB64u(credential.signature));
    return [0, 1].some((bit) => {
      try {
        const key = signature.addRecoveryBit(bit).recoverPublicKey(digest).toRawBytes(true);
        // 0x06 is the passkey scheme flag in IOTA addresses.
        return `0x${hex(blake2b(joined(Uint8Array.of(6), key), { dkLen: 32 }))}` === iotaAddress;
      } catch { return false; }
    });
  } catch { return false; }
}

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

async function link(request, env, deps, redirect = false) {
  const raw = await request.text();
  if (raw.length > 8192) return json({ ok: false, error: "too_large" }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: "invalid_input" }, 400); }
  if (!body || typeof body !== "object" || !((redirect ? "target" : "did") in body)) return json({ ok: false, error: "invalid_input" }, 400);
  const label = vanityLabel(body?.name);
  const address = String(body?.address ?? "").toLowerCase();
  const did = body?.did == null || body.did === "" ? null : String(body.did);
  const issuedAt = String(body?.issuedAt ?? "");
  const signature = String(body?.signature ?? "");
  const target = body.target === null ? null : redirectTarget(String(body.target ?? ''));
  if (!label) return json({ ok: false, error: "invalid_name" }, 400);
  if (!isAddress(address)) return json({ ok: false, error: "invalid_wallet" }, 400);
  if (redirect ? body.target !== null && !target : did !== null && !isDid(did)) return json({ ok: false, error: redirect ? "invalid_target" : "invalid_account" }, 400);
  const signedAt = Date.parse(issuedAt);
  if (!Number.isFinite(signedAt) || Math.abs(Date.now() - signedAt) > LINK_WINDOW_MS) return json({ ok: false, error: "expired" }, 400);
  const message = redirect ? redirectMessage({ label, target, address, issuedAt }) : linkMessage({ label, did, address, issuedAt });
  if (body.passkey || body.iota) {
    // The holder's linked IOTA wallet approves instead of the holder itself:
    // a passkey wallet on the device, any other IOTA wallet with its signature.
    const iota = String((body.passkey ?? body.iota)?.iotaAddress ?? "").toLowerCase();
    const approved = /^0x[0-9a-f]{64}$/.test(iota) && (body.passkey
      ? passkeyApproved(body.passkey.credential ?? {}, message, iota)
      : await deps.iotaSigned(iota, message, String(body.iota.signature ?? "")));
    if (!approved) return json({ ok: false, error: body.passkey ? "bad_passkey" : "bad_signature" }, 401);
    let linked;
    try {
      linked = await deps.linkedWallet(iota);
    } catch (error) {
      console.error("linked wallet lookup failed", String(error));
      return json({ ok: false, error: "link_unavailable" }, 503);
    }
    if (linked !== address) return json({ ok: false, error: "not_linked" }, 403);
  } else {
    if (!/^0x[0-9a-fA-F]+$/.test(signature)) return json({ ok: false, error: "bad_signature" }, 401);
    if (!(await deps.signed(address, message, signature))) return json({ ok: false, error: "bad_signature" }, 401);
  }
  let owner;
  try {
    owner = await deps.ownerOf(label);
  } catch (error) {
    console.error("owner lookup failed", String(error));
    return json({ ok: false, error: "owner_unavailable" }, 503);
  }
  if (owner !== address) return json({ ok: false, error: "not_owner" }, 403);

  const saved = await store(env, redirect ? `redirect:${label}` : label, { method: "PUT", body: JSON.stringify({ ...(redirect ? { target } : { did }), owner: address, signedAt, at: new Date().toISOString() }) });
  if (saved?.error === "replayed") return json({ ok: false, error: "replayed" }, 409);
  return json({ ok: true, enabled: true, name: `${label}.vanity`, handle: handleFor(label), ...(redirect ? { target } : { did }) });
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

  const nameLabel = labelFromHost(host);
  if (nameLabel && !url.pathname.startsWith('/.well-known/')) {
    if (!['GET', 'HEAD'].includes(request.method)) return text('Method not allowed', 405);
    const saved = env?.HANDLES ? await store(env, `redirect:${nameLabel}`) : null;
    let target = null;
    if (saved?.target && redirectTarget(saved.target)) {
      try { if (await deps.ownerOf(nameLabel) === saved.owner) target = saved.target; }
      catch { return text('Name ownership cannot be verified right now', 503); }
    }
    return new Response(null, { status: 302, headers: { location: target ?? defaultNameRedirect(nameLabel, url.pathname, url.search), 'cache-control': 'no-store' } });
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
  if (request.method === 'GET' && segs.length === 3 && segs[1] === 'redirect') {
    const label = vanityLabel(decodeURIComponent(segs[2]));
    if (!label) return json({ ok: false, error: 'invalid_name' }, 400);
    const saved = await store(env, `redirect:${label}`);
    let target = null;
    if (saved?.target) {
      try { if (await deps.ownerOf(label) === saved.owner) target = saved.target; }
      catch { return json({ ok: false, error: 'owner_unavailable' }, 503); }
    }
    return json({ ok: true, enabled: true, target, defaultUrl: defaultNameRedirect(label) });
  }
  if (request.method === 'POST' && url.pathname === '/bluesky/redirect') return link(request, env, deps, true);
  if (request.method === "POST" && segs.length === 2 && segs[1] === "link") return link(request, env, deps);
  return json({ ok: false, error: "not_found" }, 404);
}
