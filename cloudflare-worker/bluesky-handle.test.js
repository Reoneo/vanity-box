import { describe, expect, it } from "bun:test";
import { privateKeyToAccount } from "viem/accounts";
import { blueskyRoute, HandleStore } from "./bluesky-handle.js";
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
});
