import { describe, expect, it } from 'vitest'
import {
  buildTomorrowPlan,
  candidatosPrioridade,
  dataDaDecisao,
  escolherPrioridade,
  proximaSegundaIso,
} from '../eveningPlan'
import { gastosDoDia, type FinanceTx } from '../finance'
import type { MobileTask } from '../tasks'

// quinta, 17/12/2026, 21h
const REF = new Date(2026, 11, 17, 21, 0, 0)
const HOJE = '2026-12-17'
const AMANHA = '2026-12-18'

function task(id: string, p: Partial<MobileTask> = {}): MobileTask
{
  return {
    id,
    titulo: `Tarefa ${id}`,
    status: 'todo',
    dataVencimento: HOJE,
    horaMinutos: null,
    estimativaMinutos: 30,
    progresso: 0,
    checklist: [],
    anotacao: '',
    prioridade: 2,
    ...p,
  }
}

function tx(id: string, p: Partial<FinanceTx> = {}): FinanceTx
{
  return { id, titulo: `Gasto ${id}`, valor: 10, categoria: 'outros', data: HOJE, tipo: 'despesa', ...p }
}

describe('Fechamento do dia - Semana = próxima segunda', () =>
{
  it('de terça a sábado vai para a segunda seguinte', () =>
  {
    expect(proximaSegundaIso('2026-12-15')).toBe('2026-12-21')
    expect(proximaSegundaIso('2026-12-17')).toBe('2026-12-21')
    expect(proximaSegundaIso('2026-12-19')).toBe('2026-12-21')
  })

  it('domingo vai para amanhã e segunda vai para a outra segunda', () =>
  {
    expect(proximaSegundaIso('2026-12-20')).toBe('2026-12-21')
    expect(proximaSegundaIso('2026-12-21')).toBe('2026-12-28')
  })

  it('atravessa mês e ano', () =>
  {
    expect(proximaSegundaIso('2026-12-31')).toBe('2027-01-04')
  })

  it('dataDaDecisao: amanhã, semana e as que não mudam data', () =>
  {
    expect(dataDaDecisao('amanha', HOJE)).toBe(AMANHA)
    expect(dataDaDecisao('semana', HOJE)).toBe('2026-12-21')
    expect(dataDaDecisao('depois', HOJE)).toBeNull()
    expect(dataDaDecisao('feito', HOJE)).toBeNull()
    expect(dataDaDecisao('soltar', HOJE)).toBeNull()
  })

  it('no domingo, Semana entra no plano de amanhã; nos outros dias, não', () =>
  {
    const base = { drafts: [], checkin: { mood: 4, energia: 'media' as const, ansiedade: 0 as const }, ctx: { capacityMinutes: 240 } as never }
    const domingo = buildTomorrowPlan({ ...base, tasks: [task('a', { dataVencimento: '2026-12-20' })], carry: { a: 'semana' }, ref: new Date(2026, 11, 20, 21) })
    expect(domingo.essentials.map((i) => i.taskId)).toContain('a')
    const quinta = buildTomorrowPlan({ ...base, tasks: [task('a')], carry: { a: 'semana' }, ref: REF })
    expect([...quinta.essentials, ...quinta.ifEnergy].map((i) => i.taskId)).not.toContain('a')
    expect(quinta.later.map((l) => l.item.taskId)).not.toContain('a')
  })
})

describe('Fechamento do dia - 1 prioridade de amanhã', () =>
{
  const tasks = [
    task('amanha-p3', { dataVencimento: AMANHA, prioridade: 3 }),
    task('amanha-p1-tarde', { dataVencimento: AMANHA, prioridade: 1, horaMinutos: 15 * 60 }),
    task('amanha-p1-cedo', { dataVencimento: AMANHA, prioridade: 1, horaMinutos: 9 * 60 }),
    task('ficou-amanha'),
    task('ficou-semana'),
    task('feita', { dataVencimento: AMANHA, status: 'done' }),
    task('depois', { dataVencimento: '2026-12-25' }),
  ]

  it('candidatas: abertas de amanhã + o que ficou e vai para amanhã, ordenadas por prioridade e hora', () =>
  {
    const c = candidatosPrioridade(tasks, { 'ficou-amanha': 'amanha', 'ficou-semana': 'semana' }, 'normal', REF)
    expect(c.map((t) => t.id)).toEqual(['amanha-p1-cedo', 'amanha-p1-tarde', 'ficou-amanha', 'amanha-p3'])
  })

  it('sem decisão, usa a decisão padrão do modo', () =>
  {
    const gentil = candidatosPrioridade([task('x')], {}, 'gentil', REF)
    expect(gentil).toEqual([])
    const normal = candidatosPrioridade([task('x')], {}, 'normal', REF)
    expect(normal.map((t) => t.id)).toEqual(['x'])
  })

  it('escolherPrioridade: mantém a escolhida válida, senão sugere a primeira', () =>
  {
    const c = candidatosPrioridade(tasks, { 'ficou-amanha': 'amanha' }, 'normal', REF)
    expect(escolherPrioridade(c, 'ficou-amanha')?.id).toBe('ficou-amanha')
    expect(escolherPrioridade(c, 'feita')?.id).toBe('amanha-p1-cedo')
    expect(escolherPrioridade(c, null)?.id).toBe('amanha-p1-cedo')
    expect(escolherPrioridade([], 'x')).toBeNull()
  })
})

describe('Fechamento do dia - gastos de hoje em centavos', () =>
{
  it('soma só despesas do dia, sem transferência, descontando a parte dividida', () =>
  {
    const r = gastosDoDia([
      tx('a', { valor: 12.9 }),
      tx('b', { valor: 0.1 }),
      tx('c', { valor: 0.2, data: `${HOJE}T10:30:00` }),
      tx('d', { valor: 100, divisao: { pessoa: 'Ana', valorOutro: 40.35 } }),
      tx('e', { valor: 50, tipo: 'receita' }),
      tx('f', { valor: 30, transferPairId: 'p' }),
      tx('g', { valor: 99, data: '2026-12-16' }),
    ], HOJE)
    expect(r.itens.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd'])
    expect(r.totalCentavos).toBe(1290 + 10 + 20 + 5965)
    expect(Number.isInteger(r.totalCentavos)).toBe(true)
  })

  it('vazio e nulo dão zero', () =>
  {
    expect(gastosDoDia(null, HOJE)).toEqual({ itens: [], totalCentavos: 0 })
    expect(gastosDoDia([], HOJE).totalCentavos).toBe(0)
  })
})
