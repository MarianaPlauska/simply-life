-- 086 - o servidor volta a gravar tarefas (webhook do Orbis, crons)
-- Em produção o service_role estava sem permissão em tarefas_unificadas (PostgREST 403).
-- O /api/webhooks/ingest aceitava o segredo e respondia 200, mas cada item voltava com
-- "permission denied" e nada entrava. As migrations só davam grant ao authenticated/anon,
-- e as tabelas novas recebiam GRANT ... TO service_role uma a uma.
-- service_role é só do servidor e já ignora RLS: este é o padrão do Supabase.

GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;

-- versiona a correção feita no painel: gen_random_bytes e digest ficam no schema extensions
ALTER FUNCTION public.rotate_webhook_secret() SET search_path = public, extensions;

NOTIFY pgrst, 'reload schema';
