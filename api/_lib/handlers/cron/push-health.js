// Push - medicamentos na janela + lembrete de bem-estar (humor do dia)

import { getSupabaseAdmin } from '../../supabaseAdmin.js';
import { enrichPushPayload } from '../../pushActionPayload.js';
import { isPushSnoozed } from '../../pushSnooze.js';
import { sendPushToSubscriptions } from '../../sendPushFanout.js';
import {
  buildDosesHoje,
  mensagemGentilDose,
  doseDeliveryKey,
} from '../../medicamentosScheduleServer.js';
import { relogioDeSaoPaulo } from '../../fusoServidor.js';

function localTodayIso(now = new Date())
{
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function diasEntre(hoje, alvo)
{
  const a = new Date(`${hoje}T12:00:00`);
  const b = new Date(`${alvo}T12:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

const CONSULTA_PUSH_DIAS = [7, 3, 1, 0];
/** dose que passou há mais que isso não vira aviso (ex.: primeira rodada depois do deploy) */
const DOSE_ATRASO_MAX_MIN = 120;
/** aviso de consulta só de dia */
const CONSULTA_DAS = 9;
const CONSULTA_ATE = 21;

function mensagemConsultaPush(nome, consulta, dias)
{
  if (dias === 0) return `É hoje, para renovar a receita de ${nome}. Leve a receita antiga, se tiver.`;
  if (dias === 1) return `É amanhã, para renovar a receita de ${nome}. Vale separar a receita antiga hoje.`;
  const data = `${String(consulta).slice(8, 10)}/${String(consulta).slice(5, 7)}`;
  return `Dia ${data}, daqui a ${dias} dias, para renovar a receita de ${nome}. Dá tempo de se organizar.`;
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
    .select('id, user_id, endpoint, p256dh, auth_key, provider');

  if (subsErr)
  {
    return res.status(500).json({ error: subsErr.message });
  }

  const byUser = new Map();
  for (const row of subs || [])
  { 
    if (!byUser.has(row.user_id))
    {
      byUser.set(row.user_id, []);
    }
    byUser.get(row.user_id).push(row);
  }

  const now = new Date();
  // o agendador roda a cada 5 min: horário das doses e "hoje" no calendário de São Paulo
  const local = relogioDeSaoPaulo(now);
  const today = localTodayIso(local);
  const nowMin = local.getHours() * 60 + local.getMinutes();
  const consultaNaHora = local.getHours() >= CONSULTA_DAS && local.getHours() < CONSULTA_ATE;
  const summary = [];

  for (const [userId, userSubs] of byUser.entries())
  {
    try
    {
      let medSent = 0;
      let wellbeingSent = 0;
      let consultaSent = 0;

      const [{ data: medicamentos }, { data: tomadas }, { data: medDelivered }] = await Promise.all([
        supabase.from('medicamentos').select('*').eq('user_id', userId),
        supabase.from('medicamento_tomadas').select('*').eq('user_id', userId),
        supabase.from('push_medication_deliveries').select('dose_key').eq('user_id', userId),
      ]);

      const medDeliveredSet = new Set((medDelivered || []).map((d) => d.dose_key));
      const doses = buildDosesHoje(medicamentos || [], tomadas || [], local);
      // cada dose que chegou na hora e não foi tomada vai uma vez (remédio ignora o silêncio da noite)
      const vencidas = doses.filter((d) => d.status !== 'tomado' && d.minutos <= nowMin && nowMin - d.minutos <= DOSE_ATRASO_MAX_MIN);

      for (const pendente of vencidas)
      {
        const doseKey = doseDeliveryKey(pendente.medicamentoId, pendente.horario, today);
        if (!medDeliveredSet.has(doseKey) && !(await isPushSnoozed(supabase, userId, doseKey, now)))
        {
          const payload = enrichPushPayload({
            ...mensagemGentilDose(pendente),
            url: '/saude#medicamentos',
            tag: `med-${doseKey}`,
          }, {
            userId,
            kind: 'med',
            snoozeKey: doseKey,
            medicamentoId: pendente.medicamentoId,
            horario: pendente.horario,
          });
          const fanout = await sendPushToSubscriptions(supabase, userSubs, payload);
          const anyOk = fanout.sent > 0;
          if (anyOk)
          {
            await supabase.from('push_medication_deliveries').upsert({
              user_id: userId,
              dose_key: doseKey,
              sent_at: now.toISOString(),
            });
            medSent += 1;
          }
        }
      }

      for (const med of consultaNaHora ? medicamentos || [] : [])
      {
        const cfg = typeof med.config === 'object' && med.config !== null ? med.config : {};
        const consulta = cfg.consulta_renovacao;
        if (!consulta) continue;

        const dias = diasEntre(today, consulta);
        if (!CONSULTA_PUSH_DIAS.includes(dias)) continue;

        const consultaKey = `consulta:${med.id}:${consulta}:d${dias}`;
        if (medDeliveredSet.has(consultaKey)) continue;

        const payload = {
          title: dias === 0 ? 'Sua consulta é hoje' : dias === 1 ? 'Sua consulta é amanhã' : 'Consulta chegando',
          body: mensagemConsultaPush(med.nome, consulta, dias),
          url: '/kanban',
          tag: consultaKey,
        };

        const fanout = await sendPushToSubscriptions(supabase, userSubs, payload);
          const anyOk = fanout.sent > 0;
          if (anyOk)
        {
          await supabase.from('push_medication_deliveries').upsert({
            user_id: userId,
            dose_key: consultaKey,
            sent_at: now.toISOString(),
          });
          consultaSent += 1;
        }
      }

      // O humor vazio ("quando quiser, um toque") saiu daqui. Ele empilhava em cima do aviso local
      // e era o tipo de frase que a pessoa aprende a ignorar. Remédio e consulta continuam.
      summary.push({ user_id: userId, medSent, consultaSent, wellbeingSent });
    }
    catch (err)
    {
      summary.push({ user_id: userId, error: err?.message || 'push failed' });
    }
  }

  return res.status(200).json({
    status: 'ok',
    users: byUser.size,
    results: summary,
  });
}
