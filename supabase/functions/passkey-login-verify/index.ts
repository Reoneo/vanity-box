import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { blake2b } from "https://esm.sh/@noble/hashes@1.7.1/blake2b";
import { bytesToHex } from "https://esm.sh/@noble/hashes@1.7.1/utils";
import { b64urlDecode, verifyPasskeyAssertion } from "./passkeyAssertion.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// ──── IOTA Address Derivation ────
const PASSKEY_FLAG = 0x06;
const IOTA_ADDRESS_LENGTH = 32;

function derivePasskeyIotaAddress(compressedPubKey: Uint8Array): string {
  if (compressedPubKey.length !== 33) {
    throw new Error(`Expected 33-byte compressed P-256 key, got ${compressedPubKey.length}`);
  }
  const input = new Uint8Array(1 + compressedPubKey.length);
  input[0] = PASSKEY_FLAG;
  input.set(compressedPubKey, 1);
  const hash = blake2b(input, { dkLen: 32 });
  const hex = bytesToHex(hash).slice(0, IOTA_ADDRESS_LENGTH * 2);
  return "0x" + hex.padStart(IOTA_ADDRESS_LENGTH * 2, "0");
}

/** Check if an address looks like a placeholder (not a real on-chain address) */
function isPlaceholderAddress(addr: string | null): boolean {
  if (!addr) return true;
  if (/^passkey/i.test(addr)) return true;
  if (/^pending/i.test(addr)) return true;
  if (/^wallet$/i.test(addr)) return true;
  if (/^unknown$/i.test(addr)) return true;
  return false;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { challengeSessionId, origin, rpId, credential } = await req.json();

    if (!challengeSessionId || !origin || !rpId || !credential) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Challenge, site, device confirmation and the passkey's signature against
    // the saved key are all checked here. Nothing below runs without them.
    const checked = await verifyPasskeyAssertion(supabase, { challengeSessionId, origin, rpId, credential });
    if (!checked.ok) {
      return new Response(
        JSON.stringify({ error: checked.error }),
        { status: checked.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const updateResult = checked.binding;
    const signCount = checked.signCount;
    const credentialIdHex = checked.credentialIdHex;

    let iotaWalletAddress = updateResult?.iota_wallet_address;

    // 7) Auto-migrate: if the stored address is a placeholder, derive the real address
    //    from the stored public key using the Passkey scheme
    if (isPlaceholderAddress(iotaWalletAddress) && updateResult?.public_key) {
      try {
        // public_key is stored as base64 in the RPC response
        const pubKeyBytes = typeof updateResult.public_key === "string"
          ? b64urlDecode(updateResult.public_key.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, ""))
          : null;

        if (pubKeyBytes && pubKeyBytes.length === 33) {
          const derivedAddress = derivePasskeyIotaAddress(pubKeyBytes);
          console.log(
            "[passkey-login-verify] Auto-migrating placeholder address:",
            iotaWalletAddress, "→", derivedAddress
          );
          iotaWalletAddress = derivedAddress;

          // Note: Updating the binding's wallet address in the DB would require a new RPC
          // For now, return the derived address and the client will use it
        }
      } catch (e) {
        console.error("[passkey-login-verify] Failed to auto-migrate address:", e);
      }
    }

    // Audit success
    await supabase.rpc("passkey_audit", {
      p_event_type: "passkey_login",
      p_success: true,
      p_user_id: updateResult?.user_id,
      p_iota_wallet_address: iotaWalletAddress,
      p_credential_id: `\\x${credentialIdHex}`,
      p_bind_session_id: challengeSessionId,
      p_metadata: { signCount, bindingLevel: updateResult?.binding_level },
    });

    return new Response(
      JSON.stringify({
        ok: true,
        binding: {
          id: updateResult?.id,
          userId: updateResult?.user_id,
          iotaWalletAddress,
          signCount,
          bindingLevel: updateResult?.binding_level,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("passkey-login-verify error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
