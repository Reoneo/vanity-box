import { describe, expect, it } from "bun:test";
import { privateKeyToAccount } from "viem/accounts";
import { p256 } from "@noble/curves/p256";
import { blake2b } from "@noble/hashes/blake2b";
import { sha256 } from "@noble/hashes/sha256";
import { blueskyRoute, HandleStore, iotaSigned, passkeyApproved } from "./bluesky-handle.js";
import { Ed25519Keypair } from "@iota/iota-sdk/keypairs/ed25519";
import { linkMessage, vanityLabel, handleFor, labelFromHost } from "../src/lib/blueskyHandle.ts";

const holder = privateKeyToAccount("0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d");
const stranger = privateKeyToAccount("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a");
const DID = "did:plc:abcdefghijklmnopqrstuvwx";

function fakeEnv() {
  const data = new Map();
  const storage = { get: async (k) => data.get(k), put: async (k, v) => void data.set(k, v), delete: async (k) => void data.delete(k) };
  const object = new HandleStore({ storage });
  return { HANDLES: { idFromName: (n) => n, get: () => ({ fetch: (url, init) => object.fetch(new Request(url, init)) }) } };
}
// mrs.vanity is held by `holder`; signatures are checked for real.
const deps = {
  ownerOf: async (label) => (label === "mrs" ? holder.address.toLowerCase() : null),
  signed: async (address, message, signature) => (await import("viem")).verifyMessage({ address, message, signature }),
};

async function send(env, account, { did = DID, issuedAt = new Date().toISOString(), name = "mrs.vanity" } = {}) {
  const address = account.address;
  const signature = await account.signMessage({ message: linkMessage({ label: vanityLabel(name), did, address, issuedAt }) });
  return blueskyRoute(new Request("https://id.vanity.box/bluesky/link", {
    method: "POST", body: JSON.stringify({ name, did, address, issuedAt, signature }),
  }), env, deps);
}
const check = (env, host = "mrs.vanity.box") => blueskyRoute(new Request(`https://${host}/.well-known/atproto-did`), env, deps);

describe(".vanity names as Bluesky handles", () => {
  it("turns mrs.vanity into the handle mrs.vanity.box", () => {
    expect(handleFor(vanityLabel("Mrs.Vanity"))).toBe("mrs.vanity.box");
    expect(labelFromHost("MRS.vanity.box")).toBe("mrs");
    expect(vanityLabel("www.vanity")).toBeNull();
    expect(vanityLabel("not a name.vanity")).toBeNull();
  });

  it("answers Bluesky's check with the account once the holder links the name", async () => {
    const env = fakeEnv();
    expect((await check(env)).status).toBe(404);
    const saved = await send(env, holder);
    expect(await saved.json()).toMatchObject({ ok: true, handle: "mrs.vanity.box", did: DID });
    const answer = await check(env);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("content-type")).toContain("text/plain");
    expect(await answer.text()).toBe(DID);
  });

  it("refuses a wallet that does not hold the name", async () => {
    const env = fakeEnv();
    const refused = await send(env, stranger);
    expect(refused.status).toBe(403);
    expect((await check(env)).status).toBe(404);
  });

  it("refuses a signature for a different account or an old request", async () => {
    const env = fakeEnv();
    const issuedAt = new Date().toISOString();
    const signature = await holder.signMessage({ message: linkMessage({ label: "mrs", did: DID, address: holder.address, issuedAt }) });
    const swapped = await blueskyRoute(new Request("https://id.vanity.box/bluesky/link", {
      method: "POST", body: JSON.stringify({ name: "mrs.vanity", did: "did:plc:zzzzzzzzzzzzzzzzzzzzzzzz", address: holder.address, issuedAt, signature }),
    }), env, deps);
    expect(swapped.status).toBe(401);
    const old = await send(env, holder, { issuedAt: new Date(Date.now() - 6 * 60 * 1000).toISOString() });
    expect(old.status).toBe(400);
    expect((await check(env)).status).toBe(404);
  });

  it("lets the holder remove the handle again", async () => {
    const env = fakeEnv();
    await send(env, holder);
    expect((await send(env, holder, { did: null })).status).toBe(200);
    expect((await check(env)).status).toBe(404);
  });

  it("rejects replaying an already saved signature and a stale link after transfer", async () => {
    const env = fakeEnv();
    const issuedAt = new Date().toISOString();
    expect((await send(env, holder, { issuedAt })).status).toBe(200);
    expect((await send(env, holder, { issuedAt })).status).toBe(409);
    const answer = await blueskyRoute(new Request("https://mrs.vanity.box/.well-known/atproto-did"), env, { ...deps, ownerOf: async () => stranger.address.toLowerCase() });
    expect(answer.status).toBe(404);
  });

  it("reports availability honestly when its storage is not configured", async () => {
    const answer = await blueskyRoute(new Request("https://id.vanity.box/bluesky/status"), {});
    expect(answer.status).toBe(503);
    expect(await answer.json()).toMatchObject({ enabled: false });
    expect(await (await blueskyRoute(new Request("https://id.vanity.box/bluesky/status"), fakeEnv())).json()).toMatchObject({ enabled: true });
  });

  it("leaves other addresses to the rest of the worker", async () => {
    expect(await blueskyRoute(new Request("https://id.vanity.box/card/mrs.vanity.jpg"), fakeEnv(), deps)).toBeNull();
  });

  // A passkey wallet: its IOTA address is the hash of the passkey's public key.
  const b64u = (bytes) => Buffer.from(bytes).toString("base64url");
  function passkeyWallet() {
    const secret = p256.utils.randomPrivateKey();
    const key = p256.getPublicKey(secret, true);
    const iotaAddress = `0x${Buffer.from(blake2b(Uint8Array.of(6, ...key), { dkLen: 32 })).toString("hex")}`;
    const approve = (message, { flags = 0x05, type = "webauthn.get" } = {}) => {
      const clientData = new TextEncoder().encode(JSON.stringify({ type, challenge: b64u(sha256(new TextEncoder().encode(message))), origin: "https://vanity.box" }));
      const authenticator = Uint8Array.of(...sha256(new TextEncoder().encode("vanity.box")), flags, 0, 0, 0, 1);
      const signature = p256.sign(sha256(Uint8Array.of(...authenticator, ...sha256(clientData))), secret, { lowS: false }).toDERRawBytes();
      return { clientDataJSON: b64u(clientData), authenticatorData: b64u(authenticator), signature: b64u(signature) };
    };
    return { iotaAddress, approve };
  }
  async function sendPasskey(env, wallet, { linked = holder.address.toLowerCase(), signs, did = DID, options } = {}) {
    const issuedAt = new Date().toISOString();
    const address = holder.address;
    const message = linkMessage({ label: "mrs", did, address, issuedAt });
    return blueskyRoute(new Request("https://id.vanity.box/bluesky/link", {
      method: "POST",
      body: JSON.stringify({ name: "mrs.vanity", did, address, issuedAt, passkey: { iotaAddress: wallet.iotaAddress, credential: wallet.approve(signs ?? message, options) } }),
    }), env, { ...deps, linkedWallet: async () => linked });
  }

  it("lets the passkey wallet linked to the holder verify without the holder's signature", async () => {
    const env = fakeEnv();
    const saved = await sendPasskey(env, passkeyWallet());
    expect(await saved.json()).toMatchObject({ ok: true, handle: "mrs.vanity.box", did: DID });
    expect(await (await check(env)).text()).toBe(DID);
  });

  it('uses linked passkey approval for redirects without reconnecting the holder', async () => {
    const { redirectMessage } = await import('../src/lib/blueskyHandle.ts');
    const env = fakeEnv(); const wallet = passkeyWallet();
    const issuedAt = new Date().toISOString(); const address = holder.address;
    const message = redirectMessage({ label: 'mrs', target: 'https://google.com/', address, issuedAt });
    const request = () => new Request('https://id.vanity.box/bluesky/redirect', { method: 'POST', body: JSON.stringify({ name: 'mrs.vanity', target: 'https://google.com/', address, issuedAt, passkey: { iotaAddress: wallet.iotaAddress, credential: wallet.approve(message) } }) });
    expect((await blueskyRoute(request(), env, { ...deps, linkedWallet: async () => null })).status).toBe(403);
    expect((await blueskyRoute(request(), env, { ...deps, linkedWallet: async () => address.toLowerCase() })).status).toBe(200);
    expect((await blueskyRoute(new Request('https://mrs.vanity.box/'), env, deps)).headers.get('location')).toBe('https://google.com/');
  });

  it("refuses a passkey wallet that is linked to another wallet or to none", async () => {
    const env = fakeEnv();
    expect((await sendPasskey(env, passkeyWallet(), { linked: stranger.address.toLowerCase() })).status).toBe(403);
    expect((await sendPasskey(env, passkeyWallet(), { linked: null })).status).toBe(403);
    expect((await check(env)).status).toBe(404);
  });

  it("refuses a passkey approval of something else, without device confirmation, or from another passkey", async () => {
    const env = fakeEnv();
    const wallet = passkeyWallet();
    expect((await sendPasskey(env, wallet, { signs: "another request" })).status).toBe(401);
    expect((await sendPasskey(env, wallet, { options: { flags: 0x01 } })).status).toBe(401);
    expect((await sendPasskey(env, wallet, { options: { type: "webauthn.create" } })).status).toBe(401);
    const other = passkeyWallet();
    expect((await sendPasskey(env, { iotaAddress: wallet.iotaAddress, approve: other.approve })).status).toBe(401);
    expect(passkeyApproved({}, "x", wallet.iotaAddress)).toBe(false);
    expect((await check(env)).status).toBe(404);
  });

  it("lets a linked IOTA wallet verify with its own signature, and refuses a wallet signing for another", async () => {
    const env = fakeEnv();
    const wallet = new Ed25519Keypair();
    const iotaAddress = wallet.getPublicKey().toIotaAddress();
    const issuedAt = new Date().toISOString();
    const address = holder.address;
    const message = linkMessage({ label: "mrs", did: DID, address, issuedAt });
    const { signature } = await wallet.signPersonalMessage(new TextEncoder().encode(message));
    const withReal = (iota, linked) => blueskyRoute(new Request("https://id.vanity.box/bluesky/link", {
      method: "POST", body: JSON.stringify({ name: "mrs.vanity", did: DID, address, issuedAt, iota }),
    }), env, { ...deps, iotaSigned, linkedWallet: async () => linked });
    expect((await withReal({ iotaAddress: new Ed25519Keypair().getPublicKey().toIotaAddress(), signature }, address.toLowerCase())).status).toBe(401);
    expect((await withReal({ iotaAddress, signature }, stranger.address.toLowerCase())).status).toBe(403);
    expect((await check(env)).status).toBe(404);
    expect(await (await withReal({ iotaAddress, signature }, address.toLowerCase())).json()).toMatchObject({ ok: true, did: DID });
    expect(await (await check(env)).text()).toBe(DID);
  });
});

describe('owner-controlled website redirects', () => {
  async function redirect(env, account, target, extra = {}) {
    const { redirectMessage } = await import('../src/lib/blueskyHandle.ts');
    const issuedAt = extra.issuedAt ?? new Date().toISOString();
    const address = account.address;
    const signature = await account.signMessage({ message: redirectMessage({ label: 'mrs', target, address, issuedAt }) });
    return blueskyRoute(new Request('https://id.vanity.box/bluesky/redirect', { method: 'POST', body: JSON.stringify({ name: 'mrs.vanity', target, address, issuedAt, signature, ...extra }) }), env, deps);
  }
  const open = (env, more = {}) => blueskyRoute(new Request('https://mrs.vanity.box/'), env, { ...deps, ...more });
  it('keeps normal profile forwarding as the default', async () => {
    const answer = await open(fakeEnv());
    expect(answer.status).toBe(302);
    expect(answer.headers.get('location')).toBe('https://vanity.box/mrs.vanity');
  });
  it('saves the holder destination without altering Bluesky and restores the default', async () => {
    const env = fakeEnv();
    await send(env, holder);
    expect((await redirect(env, holder, 'https://google.com/')).status).toBe(200);
    expect((await open(env)).headers.get('location')).toBe('https://google.com/');
    expect(await (await check(env)).text()).toBe(DID);
    expect((await redirect(env, holder, null, { issuedAt: new Date(Date.now() + 1).toISOString() })).status).toBe(200);
    expect((await open(env)).headers.get('location')).toBe('https://vanity.box/mrs.vanity');
    expect(await (await check(env)).text()).toBe(DID);
  });
  it('refuses non-holders, altered destinations, expired and replayed approvals', async () => {
    const env = fakeEnv();
    expect((await redirect(env, stranger, 'https://google.com/')).status).toBe(403);
    const { redirectMessage } = await import('../src/lib/blueskyHandle.ts');
    const issuedAt = new Date().toISOString();
    const signature = await holder.signMessage({ message: redirectMessage({ label: 'mrs', target: 'https://google.com/', address: holder.address, issuedAt }) });
    expect((await redirect(env, holder, 'https://example.com/', { signature, issuedAt })).status).toBe(401);
    expect((await redirect(env, holder, 'https://google.com/', { issuedAt: new Date(Date.now() - 360000).toISOString() })).status).toBe(400);
    expect((await redirect(env, holder, 'https://google.com/', { issuedAt })).status).toBe(200);
    expect((await redirect(env, holder, 'https://google.com/', { issuedAt })).status).toBe(409);
  });
  it('stops using a former holder destination after transfer', async () => {
    const env = fakeEnv();
    await redirect(env, holder, 'https://google.com/');
    expect((await open(env, { ownerOf: async () => stranger.address.toLowerCase() })).headers.get('location')).toBe('https://vanity.box/mrs.vanity');
  });
  it('refuses unsafe URLs and name-address loops', async () => {
    const { redirectTarget } = await import('../src/lib/blueskyHandle.ts');
    expect(redirectTarget('Google.com')).toBe('https://google.com/');
    for (const target of ['javascript:alert(1)', 'https://user:password@example.com', 'http://127.0.0.1', 'http://localhost', 'https://mrs.vanity.box', 'https://a.local', '//evil.com', 'https://example.com\\@evil.com']) {
      expect(redirectTarget(target)).toBeNull();
      expect((await redirect(fakeEnv(), holder, target)).status).toBe(400);
    }
  });
});
