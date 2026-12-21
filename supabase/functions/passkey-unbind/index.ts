import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { verifyPasskeyAssertion } from "./passkeyAssertion.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { bindingId, reason, actor, challengeSessionId, origin, rpId, credential } = await req.json();

    if (!bindingId || !reason) {
      return new Response(
        JSON.stringify({ error: "bindingId and reason are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Removing a passkey needs an approval from a passkey of the same wallet.
    if (!challengeSessionId || !origin || !rpId || !credential) {
      return new Response(
        JSON.stringify({ error: "Passkey approval is required to remove a passkey" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    const checked = await verifyPasskeyAssertion(supabase, { challengeSessionId, origin, rpId, credential });
    if (!checked.ok) {
      return new Response(
        JSON.stringify({ error: checked.error }),
        { status: checked.status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }
    let allowed = checked.binding.id === bindingId;
    if (!allowed && checked.binding.iota_wallet_address) {
      const { data: siblings } = await supabase.rpc("passkey_get_bindings", {
        p_iota_wallet_address: checked.binding.iota_wallet_address,
      });
      allowed = Array.isArray(siblings) && siblings.some((b: { id?: string }) => b?.id === bindingId);
    }
    if (!allowed) {
      return new Response(
        JSON.stringify({ error: "This passkey cannot remove that passkey" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { error: revokeError } = await supabase.rpc("passkey_revoke_binding", {
      p_binding_id: bindingId,
      p_reason: reason,
      p_actor: actor || {},
    });

    if (revokeError) {
      console.error("Revoke error:", revokeError);
      return new Response(
        JSON.stringify({ error: "Failed to revoke binding — may not exist or already revoked" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: any) {
    console.error("passkey-unbind error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
