// POST /api/axel/diario-extrair - tarefas e gastos sugeridos a partir da entrada do Diário (Groq/Gemini)
// Corpo: { texto, dataReferencia: "YYYY-MM-DD", cargaKanban: { porDia: { "YYYY-MM-DD": n }, atrasadas, semData } }
// Exige JWT Supabase. Só roda quando a pessoa pede; nada é gravado aqui.

import { applyCors } from '../../cors.js'
import { getUserFromBearer } from '../../supabaseUser.js'
import { enforceRateLimit, sendRateLimited } from '../../rateLimit.js'
import { sanitizeTriagemRequest, triagemDoDiarioComIA } from '../../diarioTriagemServer.js'

export default async function handler(req, res)
{
  applyCors(req, res, {
    methods: 'POST, OPTIONS',
    headers: 'Content-Type, Authorization',
  })
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')

  if (req.method === 'OPTIONS') return res.status(204).end()
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })

  const user = await getUserFromBearer(req)
  if (!user) return res.status(401).json({ error: 'Não autenticado, envie Authorization: Bearer <jwt>' })

  const limited = await enforceRateLimit(req, { route: 'diario-extrair', limit: 10, windowSec: 60, key: user.id })
  if (!limited.ok) return sendRateLimited(res, limited.retryAfter)
  const dayLimited = await enforceRateLimit(req, { route: 'diario-extrair-day', limit: 60, windowSec: 86400, key: user.id })
  if (!dayLimited.ok)
  {
    res.setHeader('Retry-After', String(dayLimited.retryAfter))
    return res.status(429).json({ error: 'Cota diária atingida.', tarefas: [], gastos: [], iaDisponivel: false })
  }

  const ctx = sanitizeTriagemRequest(req.body ?? {})
  if (!ctx.texto) return res.status(400).json({ error: 'Campo texto é obrigatório' })

  try
  {
    return res.status(200).json(await triagemDoDiarioComIA(ctx))
  }
  catch (err)
  {
    console.error('[diario-extrair]', err)
    return res.status(200).json({ tarefas: [], gastos: [], iaDisponivel: false })
  }
}
