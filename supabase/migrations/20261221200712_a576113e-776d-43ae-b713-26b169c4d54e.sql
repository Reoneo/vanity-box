CREATE OR REPLACE FUNCTION public.passkey_wallet_proof_exists(
  p_bind_session_id uuid,
  p_iota_wallet_address text
) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = auth_private, public AS $$
  SELECT EXISTS (
    SELECT 1
      FROM auth_private.auth_audit_events e
     WHERE e.event_type = 'wallet_proof_checked'
       AND e.success
       AND e.bind_session_id = p_bind_session_id
       AND lower(e.iota_wallet_address) = lower(p_iota_wallet_address)
       AND e.created_at > now() - interval '15 minutes'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.passkey_wallet_proof_exists(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.passkey_wallet_proof_exists(uuid, text) TO service_role;