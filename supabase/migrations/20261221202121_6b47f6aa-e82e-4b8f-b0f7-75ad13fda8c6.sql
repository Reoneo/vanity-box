REVOKE EXECUTE ON FUNCTION public.sync_iota_cross_chain_from_links() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION auth_private.prevent_audit_mutation() SET search_path = auth_private;
ALTER FUNCTION auth_private.set_updated_at() SET search_path = auth_private;