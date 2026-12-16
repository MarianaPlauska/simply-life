import crypto from 'crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Linha = Record<string, unknown>

const SEGREDO = 'segredo-de-teste'
const USER = '11111111-1111-1111-1111-111111111111'
let tabelas: Record<string, Linha[]> = {}

/** Supabase em memória: só o que o handler de ingest usa. */
function fakeSupabase()
{
  return {
    from(tabela: string)
    {
      const filtros: [string, unknown][] = []
      let op: 'select' | 'insert' | 'update' = 'select'
      let payload: Linha = {}
      const linhas = () => (tabelas[tabela] ??= [])
      const casa = (l: Linha) => filtros.every(([k, v]) => (l[k] ?? null) === v)
      const executar = () =>
      {
        if (op === 'insert')
        {
          const dup = linhas().some((l) => l.user_id === payload.user_id && l.external_ref === payload.external_ref && !l.deletado_em)
          if (dup) return { data: null, error: { code: '23505', message: 'duplicate key' } }
          const nova = { id: linhas().length + 1, deletado_em: null, ...payload }
          linhas().push(nova)
          return { data: { ...nova }, error: null }
        }
        const achadas = linhas().filter(casa)
        if (op === 'update') achadas.forEach((l) => Object.assign(l, payload))
        return { data: achadas[0] ? { ...achadas[0] } : null, error: null }
      }
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => { filtros.push([k, v]); return q },
        is: (k: string, v: unknown) => { filtros.push([k, v]); return q },
        insert: (row: Linha) => { op = 'insert'; payload = { ...row }; return q },
        update: (patch: Linha) => { op = 'update'; payload = { ...patch }; return q },
        maybeSingle: async () => executar(),
        single: async () => executar(),
      }
      return q
    },
  }
}

vi.mock('../../../../api/_lib/supabaseAdmin.js', () => ({ getSupabaseAdmin: () => fakeSupabase() }))
vi.mock('../../../../api/_lib/rateLimit.js', () => ({
  enforceRateLimit: async () => ({ ok: true }),
  sendRateLimited: () => undefined,
}))

const { default: handler } = await import('../../../../api/_lib/handlers/webhooks/ingest.js')

function assinar(corpo: string, segredo = SEGREDO)
{
  return `sha256=${crypto.createHmac('sha256', segredo).update(corpo).digest('hex')}`
}

function resposta()
{
  return {
    statusCode: 200,
    body: {} as Record<string, any>,
    setHeader() {},
    status(c: number) { this.statusCode = c; return this },
    json(b: Record<string, any>) { this.body = b; return this },
  }
}

async function chamar(body: unknown, headers: Record<string, string>)
{
  const res = resposta()
  await handler({ method: 'POST', headers, body }, res)
  return { status: res.statusCode, body: res.body }
}

function enviar(body: Linha, assinatura?: string)
{
  return chamar(body, {
    authorization: `Bearer ${SEGREDO}`,
    'x-webhook-signature': assinatura ?? assinar(JSON.stringify(body)),
  })
}

const tarefas = () => tabelas.tarefas_unificadas ?? []

beforeEach(() =>
{
  tabelas = {
    user_webhook_secrets: [
      { user_id: USER, secret_hash: crypto.createHash('sha256').update(SEGREDO).digest('hex') },
    ],
  }
})

const base = {
  user_id: USER,
  source: 'orbis',
  external_ref: 'AVANT-142',
  title: 'Fechar relatório',
  content: 'versão 1',
  due_at: '2026-12-18',
  priority: 'baixa',
}

describe('POST /api/webhooks/ingest - upsert por external_ref', () =>
{
  it('cria a tarefa na primeira vez', async () =>
  {
    const r = await enviar(base)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ ok: true, created: true, duplicate: false })
    expect(r.body.id).toBe(1)
    expect(tarefas()).toHaveLength(1)
    expect(tarefas()[0]).toMatchObject({
      external_ref: 'orbis:AVANT-142',
      titulo: 'Fechar relatório',
      prioridade: '3',
      data_vencimento: '2026-12-18',
      status: 'pendente',
    })
  })

  it('reenvio com o mesmo external_ref atualiza título, data e prioridade sem duplicar', async () =>
  {
    await enviar(base)
    const r = await enviar({ ...base, title: 'Fechar relatório final', content: 'versão 2', due_at: '2026-12-20T14:30', priority: 'high' })
    expect(r.body).toMatchObject({ ok: true, id: 1, updated: true, duplicate: false })
    expect(r.body.created).toBeUndefined()
    expect(tarefas()).toHaveLength(1)
    expect(tarefas()[0]).toMatchObject({
      titulo: 'Fechar relatório final',
      descricao: 'versão 2',
      prioridade: '1',
      score_urgencia: 80,
      data_vencimento: '2026-12-20T14:30:00',
    })
    expect(r.body.results[0].changed).toEqual(expect.arrayContaining(['titulo', 'descricao', 'prioridade', 'data_vencimento']))
  })

  it('reenvio idêntico não muda nada', async () =>
  {
    await enviar(base)
    const r = await enviar(base)
    expect(r.body).toMatchObject({ ok: true, id: 1, updated: true, duplicate: false })
    expect(r.body.results[0].changed).toEqual([])
    expect(tarefas()).toHaveLength(1)
  })

  it('não reabre tarefa concluída no SunFy, salvo status aberto explícito', async () =>
  {
    await enviar(base)
    tarefas()[0].status = 'concluido'
    await enviar({ ...base, title: 'Novo título' })
    expect(tarefas()[0]).toMatchObject({ status: 'concluido', titulo: 'Novo título' })
    await enviar({ ...base, title: 'Novo título', status: 'reopened' })
    expect(tarefas()[0].status).toBe('pendente')
  })

  it('data relativa no texto não move a data no reenvio', async () =>
  {
    const semDue = { user_id: USER, source: 'orbis', external_ref: 'X-1', title: 'Call', content: 'amanhã 10:00' }
    await enviar(semDue)
    const antes = tarefas()[0].data_vencimento
    tarefas()[0].data_vencimento = '2000-01-01T10:00:00+00:00'
    await enviar(semDue)
    expect(antes).toBeTruthy()
    expect(tarefas()[0].data_vencimento).toBe('2000-01-01T10:00:00+00:00')
  })

  it('aceita a assinatura sobre o corpo cru quando ele vem como texto', async () =>
  {
    const cru = JSON.stringify(base, null, 2)
    const r = await chamar(cru, { authorization: `Bearer ${SEGREDO}`, 'x-webhook-signature': assinar(cru) })
    expect(r.body).toMatchObject({ ok: true, created: true })
  })

  it('recusa assinatura HMAC inválida e não grava', async () =>
  {
    const r = await enviar(base, assinar(JSON.stringify(base), 'outro-segredo'))
    expect(r.status).toBe(401)
    expect(r.body.error).toMatch(/HMAC/)
    expect(tarefas()).toHaveLength(0)
  })

  it('recusa Bearer errado', async () =>
  {
    const r = await chamar(base, { authorization: 'Bearer errado', 'x-webhook-signature': assinar(JSON.stringify(base)) })
    expect(r.status).toBe(401)
    expect(tarefas()).toHaveLength(0)
  })
})
