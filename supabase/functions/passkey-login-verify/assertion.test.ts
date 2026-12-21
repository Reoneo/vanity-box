import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { p256 } from "https://esm.sh/@noble/curves@1.9.1/p256";
import { assertionSigned, sha256 } from "./passkeyAssertion.ts";

async function approval(privateKey: Uint8Array) {
  const authenticatorData = new Uint8Array(37);
  authenticatorData.set(await sha256(new TextEncoder().encode("vanity.box")), 0);
  authenticatorData[32] = 0x05;
  const clientDataJSON = new TextEncoder().encode(
    JSON.stringify({ type: "webauthn.get", challenge: "abc", origin: "https://vanity.box" }),
  );
  const signed = new Uint8Array(37 + 32);
  signed.set(authenticatorData, 0);
  signed.set(await sha256(clientDataJSON), 37);
  const signature = p256.sign(await sha256(signed), privateKey, { lowS: false }).toDERRawBytes();
  return { authenticatorData, clientDataJSON, signature };
}

Deno.test("a passkey approval signed by the saved key is accepted", async () => {
  const key = p256.utils.randomPrivateKey();
  const a = await approval(key);
  assertEquals(await assertionSigned({ ...a, publicKey: p256.getPublicKey(key, true) }), true);
});

Deno.test("an approval signed by a different passkey is refused", async () => {
  const saved = p256.getPublicKey(p256.utils.randomPrivateKey(), true);
  const a = await approval(p256.utils.randomPrivateKey());
  assertEquals(await assertionSigned({ ...a, publicKey: saved }), false);
});

Deno.test("an approval altered after signing is refused", async () => {
  const key = p256.utils.randomPrivateKey();
  const a = await approval(key);
  a.authenticatorData[36] ^= 1;
  assertEquals(await assertionSigned({ ...a, publicKey: p256.getPublicKey(key, true) }), false);
});

Deno.test("an approval with no real signature is refused", async () => {
  const key = p256.utils.randomPrivateKey();
  const a = await approval(key);
  assertEquals(
    await assertionSigned({ ...a, signature: new Uint8Array(70), publicKey: p256.getPublicKey(key, true) }),
    false,
  );
});
