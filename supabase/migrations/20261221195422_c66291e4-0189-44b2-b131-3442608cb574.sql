CREATE OR REPLACE FUNCTION public.passkey_get_binding_by_credential(
  p_credential_id bytea
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = auth_private, public AS $$
DECLARE v_row auth_private.wallet_passkey_bindings;
BEGIN
  SELECT * INTO v_row
    FROM auth_private.wallet_passkey_bindings
   WHERE credential_id = p_credential_id
     AND status = 'active';
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  RETURN jsonb_build_object(
    'id', v_row.id,
    'user_id', v_row.user_id,
    'iota_wallet_address', v_row.iota_wallet_address,
    'sign_count', v_row.sign_count,
    'public_key', encode(v_row.public_key, 'base64'),
    'binding_level', v_row.binding_level
  );
END; $$;

REVOKE EXECUTE ON FUNCTION public.passkey_get_binding_by_credential(bytea) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.passkey_get_binding_by_credential(bytea) TO service_role;