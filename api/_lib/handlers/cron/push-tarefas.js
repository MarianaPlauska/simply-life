// Push - avisos de tarefa (linhas AVISO: da anotação) para quem usa pelo site.
// O app Android agenda os próprios avisos no aparelho; aqui só vai para inscrições web.
// Chamado a cada 5 min pelo tick. Os horários AVISO: são hora de São Paulo.

import { getSupabaseAdmin } from '../../supabaseAdmin.js';
import { sendPushToSubscriptions } from '../../sendPushFanout.js';
import { minutoEmSaoPaulo } from '../../fusoServidor.js';

// o agendador pode atrasar alguns minutos
const WINDOW_MIN = 10;
const AVISO_RE = /^AVISO:(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})$/;

function avisosDaNota(notas)
{
  const out = [];
  for (const linha of String(notas || '').split(/\r?\n/))
  {
    const m = AVISO_RE.exec(linha.trim());
    if (m) out.push(m[1]);
  }
  return out;
}

/** "Hoje às 10:00", "Amanhã", "08/01 às 15:30" a partir do data_vencimento da tarefa. */
function quando(dataVencimento, hoje, amanha, at)
{
  if (!dataVencimento) return 'Você pediu para lembrar disso agora.';
  const raw = String(dataVencimento);
  const dia = raw.slice(0, 10);
  const hora = /T(\d{2}:\d{2})/.exec(raw)?.[1] ?? null;
  if (dia === hoje && hora && at.slice(11) >= hora) return `Chegou a hora, ${hora}. Se agora não der, dá para adiar.`;
  if (dia === hoje) return hora ? `Hoje às ${hora}.` : 'É para hoje. Quando der, um passo já conta.';
  const quandoTxt = `${dia === amanha ? 'Amanhã' : `Dia ${dia.slice(8, 10)}/${dia.slice(5, 7)}`}${hora ? ` às ${hora}` : ''}`;
  return dia === amanha
    ? `${quandoTxt}. Se precisar separar algo, hoje é um bom dia.`
    : `${quandoTxt}. Fica anotado para você não carregar isso de cabeça.`;
}

export default async function handler(req, res)
{
  if (req.method !== 'GET' && req.method !== 'POST')
  {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (cronSecret && auth !== `Bearer ${cronSecret}`)
  {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase)
  {
    return res.status(500).json({ error: 'Supabase não configurado' });
  }

  const { data: subs, error: subsErr } = await supabase
    .from('push_subscriptions')
    .select('id, user_id, endpoint, p256dh, auth_key, provider')
    .neq('provider', 'expo');
  if (subsErr)
  {
    return res.status(500).json({ error: subsErr.message });
  }

  const byUser = new Map();
  for (const row of subs || [])
  {
    if (!byUser.has(row.user_id)) byUser.set(row.user_id, []);
    byUser.get(row.user_id).push(row);
  }

  const now = new Date();
  const agora = minutoEmSaoPaulo(now);
  const desde = minutoEmSaoPaulo(new Date(now.getTime() - WINDOW_MIN * 60000));
  const hoje = agora.slice(0, 10);
  const amanha = minutoEmSaoPaulo(new Date(now.getTime() + 86_400_000)).slice(0, 10);
  let sent = 0;

  for (const [userId, userSubs] of byUser.entries())
  {
    try
    {
      const { data: tarefas } = await supabase
        .from('tarefas_unificadas')
        .select('id, titulo, notas_locais, data_vencimento, status')
        .eq('user_id', userId)
        .or('status.is.null,status.not.in.(done,concluido,concluida,concluída)')
        .like('notas_locais', '%AVISO:%');

      for (const t of tarefas || [])
      {
        for (const at of avisosDaNota(t.notas_locais))
        {
          if (at > agora || at <= desde) continue;
          const chave = `tarefa:${t.id}:${at}`;
          // marca antes de enviar: dois agendadores ao mesmo tempo não mandam em dobro
          const { error: claimErr } = await supabase
            .from('bloco_avisos_enviados')
            .insert({ user_id: userId, chave, sent_at: now.toISOString() });
          if (claimErr) continue;
          const fanout = await sendPushToSubscriptions(supabase, userSubs, {
            title: String(t.titulo || 'Lembrete').trim(),
            body: quando(t.data_vencimento, hoje, amanha, at),
            url: `/task/${t.id}`,
            tag: `tarefa-${t.id}`,
          });
          sent += fanout.sent;
        }
      }
    }
    catch (err)
    {
      console.warn('[push-tarefas]', userId, err?.message);
    }
  }

  return res.status(200).json({ ok: true, sent });
}
