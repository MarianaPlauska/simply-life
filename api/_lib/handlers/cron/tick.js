// Agendador de avisos: chamado a cada 5 min pelo pg_cron do Supabase (supabase/snippets/agendar_avisos.sql).
// A Vercel Hobby só roda 1 cron por dia, então os avisos com hora dependem desta chamada.
// Cada handler guarda o que já enviou, então rodar de novo não repete aviso.

import pushBlocos from './push-blocos.js';
import pushTarefas from './push-tarefas.js';
import pushHealth from './push-health.js';
import pushBills from './push-bills.js';
import weeklyDigest from './weekly-digest.js';
import { horaEmSaoPaulo } from '../../fusoServidor.js';

/** resumo da semana sai de manhã, não à meia-noite do dia escolhido */
const RESUMO_DAS = 9;

function invokeHandler(handler, req)
{
  return new Promise((resolve) =>
  {
    const res = {
      statusCode: 200,
      status(code)
      {
        this.statusCode = code;
        return this;
      },
      json(data)
      {
        resolve({ status: this.statusCode, data });
      },
      end()
      {
        resolve({ status: this.statusCode, data: null });
      },
    };
    Promise.resolve(handler(req, res)).catch((err) => resolve({ status: 500, data: { error: err?.message } }));
  });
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

  // um handler com erro não impede os outros
  const [blocos, tarefas, saude, contas] = await Promise.all([
    invokeHandler(pushBlocos, req),
    invokeHandler(pushTarefas, req),
    invokeHandler(pushHealth, req),
    invokeHandler(pushBills, req),
  ]);
  const resumo = horaEmSaoPaulo() >= RESUMO_DAS ? await invokeHandler(weeklyDigest, req) : null;

  return res.status(200).json({
    status: 'ok',
    blocos: blocos.data,
    tarefas: tarefas.data,
    saude: saude.data,
    contas: contas.data,
    resumo: resumo?.data ?? null,
  });
}
