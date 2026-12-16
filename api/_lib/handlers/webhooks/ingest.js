// POST /api/webhooks/ingest - entrada de apps parceiros (Orbis e outros), leitura local e sem modelo

import { getSupabaseAdmin } from '../../supabaseAdmin.js';
import { resolveWebhookPlainSecret } from '../../resolveWebhookAuth.js';
import { detectProjectTag } from '../../projectTag.js';
import { ensureProjectLabel, linkLabelToTask } from '../../projectLabels.js';
import { agoraNoFuso, itensDoCorpo, normalizarEntradaExterna } from '../../entradaExterna.js';
import { enforceRateLimit, sendRateLimited } from '../../rateLimit.js';

const MAX_ITENS = 50;
const CAMPOS_SEM_ESTIMATIVA = 'id, titulo, descricao, notas_locais, snippet_100_char, prioridade, score_urgencia, data_vencimento, status, origem';
const CAMPOS = `${CAMPOS_SEM_ESTIMATIVA}, estimativa_minutos`;

// timestamptz volta como "2026-12-20T14:00:00+00:00"; o lido é "2026-12-20" ou "2026-12-20T14:00:00"
const momento = (v) => (v ? `${String(v).slice(0, 10)}T${String(v).slice(11, 19) || '00:00:00'}` : null);

function cors(res)
{
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Webhook-Signature, X-Webhook-Secret');
}

const semEstimativa = (error) => /estimativa_minutos/i.test(error?.message || '');

async function existente(supabase, userId, ref)
{
  const buscar = (campos) => supabase
    .from('tarefas_unificadas')
    .select(campos)
    .eq('user_id', userId)
    .eq('external_ref', ref)
    .is('deletado_em', null)
    .maybeSingle();
  let { data, error } = await buscar(CAMPOS);
  // banco sem a coluna (migracao 082 pendente)
  if (semEstimativa(error)) ({ data } = await buscar(CAMPOS_SEM_ESTIMATIVA));
  return data ?? null;
}

/** Só os campos que o parceiro controla e que mudaram. Status concluído fica, salvo reabertura explícita. */
function mudancas(antes, lido)
{
  const novo = lido.row;
  const patch = {};
  for (const campo of ['titulo', 'descricao', 'notas_locais', 'snippet_100_char', 'prioridade', 'score_urgencia'])
  {
    if (String(antes[campo] ?? '') === String(novo[campo] ?? '')) continue;
    patch[campo] = novo[campo];
  }
  if (lido.dataFixa && momento(antes.data_vencimento) !== momento(novo.data_vencimento))
  {
    patch.data_vencimento = novo.data_vencimento;
  }
  if (novo.estimativa_minutos && 'estimativa_minutos' in antes && antes.estimativa_minutos !== novo.estimativa_minutos)
  {
    patch.estimativa_minutos = novo.estimativa_minutos;
  }
  if (lido.reabrir && antes.status !== 'pendente') patch.status = 'pendente';
  return patch;
}

async function atualizar(supabase, userId, antes, lido)
{
  const patch = mudancas(antes, lido);
  const mudou = Object.keys(patch);
  if (!mudou.length) return { data: antes, updated: true, changed: [] };

  const update = (campos) => supabase
    .from('tarefas_unificadas')
    .update(patch)
    .eq('id', antes.id)
    .eq('user_id', userId)
    .select(campos)
    .single();
  let { data, error } = await update(CAMPOS);
  if (semEstimativa(error)) ({ data, error } = await update(CAMPOS_SEM_ESTIMATIVA));
  if (error) return { error };
  return { data, updated: true, changed: mudou };
}

/** Upsert por (user_id, external_ref). O external_ref já leva o source na frente. */
export async function gravar(supabase, userId, lido)
{
  const antes = await existente(supabase, userId, lido.externalRef);
  if (antes) return atualizar(supabase, userId, antes, lido);

  const row = { user_id: userId, external_ref: lido.externalRef, ...lido.row };
  const insert = (campos) => supabase.from('tarefas_unificadas').insert(row).select(campos).single();
  let { data, error } = await insert(CAMPOS);
  if (semEstimativa(error))
  {
    delete row.estimativa_minutos;
    ({ data, error } = await insert(CAMPOS_SEM_ESTIMATIVA));
  }
  if (error?.code === '23505')
  {
    const corrida = await existente(supabase, userId, lido.externalRef);
    if (corrida) return atualizar(supabase, userId, corrida, lido);
  }
  if (error) return { error };
  return { data, created: true };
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

  // HMAC vale sobre o corpo cru, quando existe, ou sobre JSON.stringify(body) compacto
  const cru = Buffer.isBuffer(req.rawBody) ? req.rawBody.toString('utf8') : req.rawBody;
  const corpos = [cru, bodyRaw, JSON.stringify(body)];
  const auth = await resolveWebhookPlainSecret(supabase, userId, req, corpos);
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
      const { data, created, updated, changed, error } = await gravar(supabase, userId, lido);
      if (error)
      {
        results.push({ success: false, error: error.message, title: lido.row.titulo });
        continue;
      }
      let projectTag = null;
      if (created)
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
        ok: true,
        success: true,
        id: data.id,
        ...(created ? { created: true } : { updated: true, changed }),
        duplicate: false,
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

  // item único: o resultado também sobe para o topo ({ ok, id, created|updated, duplicate })
  const unico = !Array.isArray(body.items) && results.length === 1 && results[0].success
    ? { ok: true, id: results[0].id, created: results[0].created, updated: results[0].updated, duplicate: false }
    : {};

  return res.status(200).json({
    ...unico,
    status: 'orchestrated',
    processed: results.length,
    succeeded: results.filter((r) => r.success).length,
    results,
  });
}
