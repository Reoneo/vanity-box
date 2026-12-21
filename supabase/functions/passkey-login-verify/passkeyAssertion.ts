// Copied as-is into passkey-unbind/ (functions are bundled one folder at a time): change both together.
// Passkey proof check: nothing is granted or changed until the passkey's
// signature has been checked against the key saved when it was created.
import { p256 } from "https://esm.sh/@noble/curves@1.9.1/p256";

export const ALLOWED_ORIGINS = [
  "https://vanity.box",
  "https://ens-vanity-hub.lovable.app",
  "https://id-preview--7531083c-c70e-4d19-bd87-5efe8beff8c5.lovable.app",
];

export function b64urlDecode(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}

export function hexFromBytes(buf: Uint8Array): string {
  return Array.from(buf).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", data as unknown as BufferSource));
}

/** True only when `signature` was made by `publicKey` (compressed P-256) over this exact approval. */
export async function assertionSigned(a: {
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  signature: Uint8Array;
  publicKey: Uint8Array;
}): Promise<boolean> {
  try {
    if (a.publicKey.length !== 33 || a.authenticatorData.length < 37 || a.signature.length < 8) return false;
    const clientHash = await sha256(a.clientDataJSON);
    const signed = new Uint8Array(a.authenticatorData.length + clientHash.length);
    signed.set(a.authenticatorData, 0);
    signed.set(clientHash, a.authenticatorData.length);
    const digest = await sha256(signed);
    const sig = p256.Signature.fromDER(a.signature);
    return p256.verify(sig, digest, a.publicKey, { lowS: false, prehash: false });
  } catch {
    return false;
  }
}

export interface SavedBinding {
  id: string;
  user_id: string;
  iota_wallet_address: string | null;
  sign_count: number;
  public_key: string;
  binding_level: string;
}

export type AssertionResult =
  | { ok: true; binding: SavedBinding; signCount: number; credentialIdHex: string }
  | { ok: false; status: number; error: string };

const fail = (status: number, error: string): AssertionResult => ({ ok: false, status, error });

/**
 * Checks a passkey approval end to end: one-time challenge, site, device
 * confirmation and the signature against the saved key. The saved record is
 * only touched after the signature is valid.
 */
// deno-lint-ignore no-explicit-any
export async function verifyPasskeyAssertion(supabase: any, input: {
  challengeSessionId: string;
  origin: string;
  rpId: string;
  // deno-lint-ignore no-explicit-any
  credential: any;
}): Promise<AssertionResult> {
  const { challengeSessionId, origin, rpId, credential } = input;
  const response = credential?.response;
  if (
    typeof credential?.rawId !== "string" ||
    typeof response?.clientDataJSON !== "string" ||
    typeof response?.authenticatorData !== "string" ||
    typeof response?.signature !== "string"
  ) {
    return fail(400, "Missing required fields");
  }
  if (!ALLOWED_ORIGINS.includes(origin)) return fail(403, "Origin not allowed");

  let clientDataBytes: Uint8Array;
  let authenticatorData: Uint8Array;
  let signature: Uint8Array;
  let credentialId: Uint8Array;
  // deno-lint-ignore no-explicit-any
  let clientData: any;
  try {
    clientDataBytes = b64urlDecode(response.clientDataJSON);
    authenticatorData = b64urlDecode(response.authenticatorData);
    signature = b64urlDecode(response.signature);
    credentialId = b64urlDecode(credential.rawId);
    clientData = JSON.parse(new TextDecoder().decode(clientDataBytes));
  } catch {
    return fail(400, "Malformed passkey response");
  }
  const credentialIdHex = hexFromBytes(credentialId);
  const audit = (event: string, metadata: Record<string, unknown> = {}) =>
    supabase.rpc("passkey_audit", {
      p_event_type: event,
      p_success: false,
      p_credential_id: `\\x${credentialIdHex}`,
      p_bind_session_id: challengeSessionId,
      p_metadata: metadata,
    });

  if (clientData?.type !== "webauthn.get") return fail(400, "Invalid clientDataJSON type");
  if (clientData.origin !== origin) {
    await audit("login_origin_mismatch", { expected: origin, received: clientData.origin });
    return fail(400, "Origin mismatch");
  }
  if (typeof clientData.challenge !== "string") return fail(400, "Malformed passkey response");

  // One-time challenge
  const challengeHash = await sha256(b64urlDecode(clientData.challenge));
  const { error: consumeError } = await supabase.rpc("passkey_consume_challenge", {
    p_challenge_hash: `\\x${hexFromBytes(challengeHash)}`,
    p_challenge_type: "webauthn_login",
    p_bind_session_id: challengeSessionId,
    p_expected_origin: origin,
    p_expected_rp_id: rpId,
  });
  if (consumeError) return fail(400, "Challenge invalid, expired, or already used");

  if (authenticatorData.length < 37) return fail(400, "Malformed passkey response");
  const expectedRpIdHash = await sha256(new TextEncoder().encode(rpId));
  if (hexFromBytes(authenticatorData.subarray(0, 32)) !== hexFromBytes(expectedRpIdHash)) {
    await audit("login_rpid_mismatch");
    return fail(400, "RP ID hash mismatch");
  }
  const flags = authenticatorData[32];
  if (!(flags & 0x01)) return fail(400, "User presence not verified");
  if (!(flags & 0x04)) return fail(400, "User verification not performed");

  // Read the saved key without changing anything
  const { data: binding, error: lookupError } = await supabase.rpc("passkey_get_binding_by_credential", {
    p_credential_id: `\\x${credentialIdHex}`,
  });
  if (lookupError) {
    console.error("[passkey] binding lookup failed:", lookupError);
    return fail(500, "Passkey check unavailable");
  }
  if (!binding?.public_key) return fail(401, "Credential not found or inactive");

  let publicKey: Uint8Array;
  try {
    publicKey = b64urlDecode(String(binding.public_key).replace(/\s/g, "").replace(/=+$/g, ""));
  } catch {
    return fail(401, "Credential not found or inactive");
  }

  if (!(await assertionSigned({ authenticatorData, clientDataJSON: clientDataBytes, signature, publicKey }))) {
    await audit("login_bad_signature");
    return fail(401, "Passkey signature invalid");
  }

  // Signature is valid: record the use. The counter never moves backwards.
  const reported =
    ((authenticatorData[33] << 24) | (authenticatorData[34] << 16) | (authenticatorData[35] << 8) | authenticatorData[36]) >>> 0;
  const stored = Number(binding.sign_count) || 0;
  if (reported !== 0 && reported <= stored) {
    await audit("login_sign_count_anomaly", { stored, reported });
  }
  const signCount = Math.max(stored, reported);
  const { error: updateError } = await supabase.rpc("passkey_update_sign_count", {
    p_credential_id: `\\x${credentialIdHex}`,
    p_new_sign_count: signCount,
  });
  if (updateError) return fail(401, "Credential not found or inactive");

  return { ok: true, binding: binding as SavedBinding, signCount, credentialIdHex };
}
