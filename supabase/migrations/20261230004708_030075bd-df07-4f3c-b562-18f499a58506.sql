CREATE TABLE public.profile_search_counts (
 domain_name text PRIMARY KEY CHECK (length(domain_name) <= 200 AND domain_name = lower(domain_name) AND domain_name ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
 search_count bigint NOT NULL DEFAULT 1 CHECK (search_count > 0),
 last_searched_at timestamptz NOT NULL DEFAULT now(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profile_search_counts TO anon, authenticated;
GRANT ALL ON public.profile_search_counts TO service_role;
ALTER TABLE public.profile_search_counts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public domain popularity" ON public.profile_search_counts FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX profile_search_counts_popular_idx ON public.profile_search_counts (search_count DESC, last_searched_at DESC, domain_name);
CREATE TRIGGER profile_search_counts_updated_at BEFORE UPDATE ON public.profile_search_counts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.record_profile_search(searched_name text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE clean_name text := lower(trim(searched_name));
BEGIN
 IF clean_name IS NULL OR length(clean_name) > 200 OR clean_name !~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' THEN RETURN; END IF;
 INSERT INTO public.profile_search_counts (domain_name) VALUES (clean_name)
 ON CONFLICT (domain_name) DO UPDATE SET search_count = profile_search_counts.search_count + 1, last_searched_at = now(), updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.record_profile_search(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_profile_search(text) TO anon, authenticated;