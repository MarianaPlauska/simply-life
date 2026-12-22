-- Rodar UMA vez no SQL Editor do Supabase (depois da migração 084).
-- Chama o servidor a cada 5 minutos para mandar os avisos com hora:
-- remédio, contas, consulta, tarefas e blocos do Meu Mundo (site), e o resumo da semana.
-- Troque COLE_O_CRON_SECRET pelo valor de CRON_SECRET da Vercel (Settings > Environment Variables).
-- Não salve este arquivo com o segredo de verdade no git.

CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- substitui o agendador antigo, que só chamava os blocos
SELECT cron.unschedule('meu-mundo-avisos')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'meu-mundo-avisos');

SELECT cron.unschedule('sunfy-avisos')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'sunfy-avisos');

SELECT cron.schedule(
  'sunfy-avisos',
  '*/5 * * * *',
  $$
  SELECT net.http_get(
    url := 'https://simply-life.vercel.app/api/cron/tick',
    headers := jsonb_build_object('Authorization', 'Bearer COLE_O_CRON_SECRET'),
    timeout_milliseconds := 55000
  );
  $$
);

-- limpeza semanal do registro de avisos enviados (blocos e tarefas)
SELECT cron.unschedule('meu-mundo-avisos-limpeza')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'meu-mundo-avisos-limpeza');

SELECT cron.schedule(
  'meu-mundo-avisos-limpeza',
  '0 4 * * 0',
  $$ DELETE FROM public.bloco_avisos_enviados WHERE sent_at < now() - interval '7 days'; $$
);

-- Para conferir depois: as últimas chamadas e o status de cada uma.
-- SELECT status_code, created, left(content, 300) FROM net._http_response ORDER BY created DESC LIMIT 5;
