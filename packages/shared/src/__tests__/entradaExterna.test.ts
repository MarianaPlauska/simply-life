import { describe, expect, it } from 'vitest'
import { parseEntrada } from '../entryParse'
import {
  agoraNoFuso,
  itensDoCorpo,
  lerDueAt,
  lerTexto,
  normalizarEntradaExterna,
  prioridadeNumero,
  referenciaEstavel,
  slugOrigem,
} from '../../../../api/_lib/entradaExterna.js'

/** Domingo, 13 dez 2026, 21h no Brasil. */
const REF = new Date(2026, 11, 13, 21, 0, 0)
const HOJE = '2026-12-13'

describe('lerTexto (servidor) bate com parseEntrada (app)', () =>
{
  const frases = [
    'devolver o livro amanhã 16h',
    'Reunião de alinhamento amanhã 10:00',
    'Entregar relatório 2026-12-18',
    'dentista 18/12 15h',
    'fechar mês 05/01',
    'call depois de amanhã 9h30',
    'Revisar https://orbis.app/t/42 hoje 45 min',
    'print https://cdn.x.com/a.png',
  ]
  for (const frase of frases)
  {
    it(frase, () =>
    {
      const app = parseEntrada(frase, REF)
      const srv = lerTexto(frase, HOJE)
      expect(srv.time).toBe(app.time)
      expect(srv.durationMin).toBe(app.durationMin)
      expect(srv.link).toBe(app.link)
      expect(srv.linkKind).toBe(app.linkKind)
      if (app.chips.some((c) => c.id === 'date')) expect(srv.date).toBe(app.date)
      else expect(srv.date).toBeNull()
    })
  }

  it('dia da semana é a próxima ocorrência, sem recorrência', () =>
  {
    const srv = lerTexto('Entregar sexta', HOJE)
    expect(srv.date).toBe('2026-12-18')
    expect(parseEntrada('Entregar sexta', REF).date).toBe('2026-12-18')
  })

  it('valor em reais não vira hora', () =>
  {
    expect(lerTexto('pagar 10,30', HOJE).time).toBeNull()
  })

  it('sem hora nem período devolve time null e reconhece períodos explícitos', () =>
  {
    expect(lerTexto('comprar presente pro evandro', HOJE).time).toBeNull()
    expect(lerTexto('revisar entrega no fim do dia', HOJE).time).toBe('18:00')
    expect(lerTexto('ligar de manhã', HOJE).time).toBe('09:00')
  })
})

describe('lerDueAt', () =>
{
  it('aceita só data', () =>
  {
    expect(lerDueAt('2026-12-20')).toEqual({ date: '2026-12-20', time: null })
  })
  it('meia-noite UTC fica sem hora e não vira 21:00', () =>
  {
    expect(lerDueAt('2026-12-20T00:00:00Z')).toEqual({ date: '2026-12-20', time: null })
    expect(lerDueAt('2026-12-20T00:00:00+00:00')).toEqual({ date: '2026-12-20', time: null })
  })
  it('hora sem fuso fica como veio', () =>
  {
    expect(lerDueAt('2026-12-20T14:30')).toEqual({ date: '2026-12-20', time: '14:30' })
  })
  it('hora em UTC vira hora de Brasília', () =>
  {
    expect(lerDueAt('2026-12-20T13:00:00Z')).toEqual({ date: '2026-12-20', time: '10:00' })
  })
  it('recusa lixo', () =>
  {
    expect(lerDueAt('amanhã')).toBeNull()
    expect(lerDueAt('2026-02-30')).toBeNull()
  })
})

describe('agoraNoFuso', () =>
{
  it('usa o dia civil de Brasília, não o UTC', () =>
  {
    expect(agoraNoFuso(new Date('2026-12-14T01:30:00Z')).hoje).toBe('2026-12-13')
  })
})

describe('slugOrigem', () =>
{
  it('normaliza e recusa o que não é identificador', () =>
  {
    expect(slugOrigem(' Orbis ')).toBe('orbis')
    expect(slugOrigem('meu app')).toBe('meu-app')
    expect(slugOrigem('x')).toBeNull()
    expect(slugOrigem('<script>')).toBeNull()
    expect(slugOrigem(42)).toBeNull()
  })
})

describe('idempotência', () =>
{
  it('external_ref ganha o source na frente', () =>
  {
    expect(referenciaEstavel('orbis', 'T-42', 'qualquer', null)).toBe('orbis:T-42')
    expect(referenciaEstavel('outro', 'T-42', 'qualquer', null)).not.toBe(referenciaEstavel('orbis', 'T-42', 'qualquer', null))
  })

  it('sem external_ref, mesmo título no mesmo dia é a mesma referência', () =>
  {
    const a = referenciaEstavel('orbis', undefined, 'Fechar  relatório', '2026-12-18')
    const b = referenciaEstavel('orbis', '', 'fechar relatório', '2026-12-18')
    const c = referenciaEstavel('orbis', undefined, 'fechar relatório', '2026-12-19')
    expect(a).toBe(b)
    expect(a).not.toBe(c)
  })

  it('o mesmo item lido duas vezes gera a mesma linha', () =>
  {
    const item = { source: 'orbis', external_ref: 'T-1', title: 'Revisar contrato', content: 'amanhã 10:00' }
    const um = normalizarEntradaExterna(item, { hoje: HOJE })
    const dois = normalizarEntradaExterna(item, { hoje: HOJE })
    expect(um).toEqual(dois)
  })
})

describe('normalizarEntradaExterna', () =>
{
  it('lê data e hora do texto e grava as marcas que a lista entende', () =>
  {
    const r = normalizarEntradaExterna(
      {
        source: 'orbis',
        title: 'Fechar o relatório da semana',
        content: 'Entregar sexta. Estimativa 90 min. https://orbis.app/t/9',
        priority: 'alta',
      },
      { hoje: HOJE },
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.row.data_vencimento).toBe('2026-12-18')
    expect(r.row.prioridade).toBe('1')
    expect(r.row.origem).toBe('orbis')
    expect(r.row.estimativa_minutos).toBe(90)
    expect(r.row.notas_locais).toContain('DUR:90')
    expect(r.row.notas_locais).toContain('LINK:https://orbis.app/t/9')
    expect(r.porque).toBe('texto: dia da semana')
  })

  it('due_at vence o texto', () =>
  {
    const r = normalizarEntradaExterna(
      { source: 'orbis', title: 'Reunião amanhã', due_at: '2026-12-20T14:00' },
      { hoje: HOJE },
    )
    expect(r.ok && r.row.data_vencimento).toBe('2026-12-20T14:00:00')
    expect(r.ok && r.porque).toBe('due_at')
  })

  it('url de imagem vira IMG', () =>
  {
    const r = normalizarEntradaExterna(
      { source: 'notas', title: 'Quadro', url: 'https://cdn.x.com/q.webp' },
      { hoje: HOJE },
    )
    expect(r.ok && r.row.notas_locais).toBe('IMG:https://cdn.x.com/q.webp')
  })

  it('sem data fica sem data e cai na lista', () =>
  {
    const r = normalizarEntradaExterna({ source: 'orbis', title: 'Revisar contrato' }, { hoje: HOJE })
    expect(r.ok && r.row.data_vencimento).toBeNull()
    expect(r.ok && r.porque).toBe('sem data')
  })

  it('recusa sem source ou sem título', () =>
  {
    expect(normalizarEntradaExterna({ title: 'x' }, { hoje: HOJE }).ok).toBe(false)
    expect(normalizarEntradaExterna({ source: 'orbis', title: '  ' }, { hoje: HOJE }).ok).toBe(false)
  })
})

describe('prioridadeNumero', () =>
{
  it('aceita número, português e inglês', () =>
  {
    expect([1, 2, 3, '1', 'alta', 'media', 'baixa', 'high', 'medium', 'low'].map(prioridadeNumero))
      .toEqual([1, 2, 3, 1, 1, 2, 3, 1, 2, 3])
  })
})

describe('lerDueAt com fuso', () =>
{
  it('ISO com -03:00 fica na hora de Brasília', () =>
  {
    expect(lerDueAt('2026-12-20T14:30:00-03:00')).toEqual({ date: '2026-12-20', time: '14:30' })
  })
})

describe('itensDoCorpo', () =>
{
  it('aceita item único e lote com source no topo', () =>
  {
    expect(itensDoCorpo({ user_id: 'u', source: 'orbis', title: 'a' })).toHaveLength(1)
    const lote = itensDoCorpo({ user_id: 'u', source: 'orbis', items: [{ title: 'a' }, { title: 'b', source: 'outro' }] })
    expect(lote?.map((i) => i.source)).toEqual(['orbis', 'outro'])
    expect(itensDoCorpo({ user_id: 'u' })).toBeNull()
  })
})
