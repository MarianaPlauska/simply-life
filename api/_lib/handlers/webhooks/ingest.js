// POST /api/webhooks/ingest - entrada de apps parceiros (Orbis e outros), leitura local e sem modelo

import { getSupabaseAdmin } from '../../supabaseAdmin.js';
import { resolveWebhookPlainSecret } from '../../resolveWebhookAuth.js';
import { detectProjectTag } from '../../urgencyOrchestrator.js';
import { ensureProjectLabel, linkLabelToTask } from '../../projectLabels.js';
import { agoraNoFuso, itensDoCorpo, normalizarEntradaExterna } from '../../entradaExterna.js';
import { enforceRateLimit, sendRateLimited } from '../../rateLimit.js';

const MAX_ITENS = 50;
const CAMPOS = 'id, titulo, prioridade, data_vencimento, origem';

function cors(res)
{
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Webhook-Signature, X-Webhook-Secret');
}

async function existente(supabase, userId, ref)
{
  const { data } = await supabase
    .from('tarefas_unificadas')
    .select(CAMPOS)
    .eq('user_id', userId)
    .eq('external_ref', ref)
    .is('deletado_em', null)
    .maybeSingle();
  return data ?? null;
}

async function gravar(supabase, userId, lido)
{
  const antes = await existente(supabase, userId, lido.externalRef);
  if (antes) return { data: antes, duplicate: true };

  const row = { user_id: userId, external_ref: lido.externalRef, ...lido.row };
  const insert = () => supabase.from('tarefas_unificadas').insert(row).select(CAMPOS).single();
  let { data, error } = await insert();
  // banco sem a coluna (migracao 082 pendente)
  if (error && /estimativa_minutos/i.test(error.message || ''))
  {
    delete row.estimativa_minutos;
    ({ data, error } = await insert());
  }
  if (error?.code === '23505')
  {
    const corrida = await existente(supabase, userId, lido.externalRef);
    if (corrida) return { data: corrida, duplicate: true };
  }
  if (error) return { error };
  return { data, duplicate: false };
}

export default async function handler(req, res)
{
  cors(res);
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const limited = await enforceRateLimit(req, { route: 'webhook-ingest-parceiro', limit: 60, windowSec: 60 });
  if (!limited.ok) return sendRateLimited(res, limited.retryAfter);

  const supabase = getSupabaseAdmin();
  if (!supabase) return res.status(500).json({ error: 'Supabase não configurado' });

  const bodyRaw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
  let body;
  try
  {
    body = typeof req.body === 'object' && req.body !== null ? req.body : JSON.parse(bodyRaw);
  }
  catch
  {
    return res.status(422).json({ error: 'JSON inválido' });
  }

  const userId = body?.user_id;
  const items = itensDoCorpo(body);
  if (!userId || !items?.length)
  {
    return res.status(400).json({
      error: 'Payload inválido. Use { user_id, source, title, content?, external_ref?, due_at?, priority? } ou { user_id, items[] }',
    });
  }
  if (items.length > MAX_ITENS)
  {
    return res.status(413).json({ error: `No máximo ${MAX_ITENS} itens por pedido` });
  }

  const auth = await resolveWebhookPlainSecret(supabase, userId, req, bodyRaw);
  if (!auth.ok) return res.status(auth.status).json({ error: auth.error });

  const timeZone = typeof body.timezone === 'string' ? body.timezone : 'America/Sao_Paulo';
  let hoje;
  try
  {
    hoje = agoraNoFuso(new Date(), timeZone).hoje;
  }
  catch
  {
    return res.status(400).json({ error: 'timezone inválido' });
  }

  const results = [];
  for (const item of items)
  {
    const lido = normalizarEntradaExterna(item, { hoje, timeZone });
    if (!lido.ok)
    {
      results.push({ success: false, error: lido.error, title: item?.title ?? null });
      continue;
    }
    try
    {
      const { data, duplicate, error } = await gravar(supabase, userId, lido);
      if (error)
      {
        results.push({ success: false, error: error.message, title: lido.row.titulo });
        continue;
      }
      let projectTag = null;
      if (!duplicate)
      {
        const tag = detectProjectTag(lido.row.titulo, lido.row.descricao || '');
        const label = tag ? await ensureProjectLabel(supabase, userId, tag) : null;
        if (label?.id)
        {
          await linkLabelToTask(supabase, data.id, label.id);
          projectTag = label.nome;
        }
      }
      results.push({
        success: true,
        duplicate,
        id: data.id,
        titulo: data.titulo,
        source: lido.source,
        external_ref: lido.externalRef,
        prioridade: data.prioridade,
        due_at: data.data_vencimento ?? null,
        project_tag: projectTag,
        rationale: lido.porque,
      });
    }
    catch (err)
    {
      results.push({ success: false, error: err?.message || 'Falha ao gravar', title: lido.row.titulo });
    }
  }

  return res.status(200).json({
    status: 'orchestrated',
    processed: results.length,
    succeeded: results.filter((r) => r.success).length,
    results,
  });
}
