import { describe, expect, it } from 'vitest'
import { falaDoAxel } from '../axelFala'
import { computeCycleStats } from '../cycleTracker'
import { evaluateDayCapacity, pickTasksToDeferOnLowCapacity } from '../dayCapacity'
import { buildHealthConsultationHtml, buildHealthConsultationText } from '../healthDoctorReport'
import { nextSignalIntensity, strongSignalsCount } from '../healthSignals'
import { findLifePatterns, type LifeSeries } from '../lifePatterns'
import {
  formatMedMinutes,
  medDayState,
  medsCommittedMonthCost,
  medsRefillAlerts,
  medsTakenCount,
  type Medicamento,
  type MedicamentoDoseLog,
} from '../medicamentos'
import { medsAdherencePct, validateMedDraft } from '../medicamentosSchedule'
import type { MobileTask } from '../tasks'

function task(id: string, p: Partial<MobileTask> = {}): MobileTask
{
  return {
    id,
    titulo: `Tarefa ${id}`,
    status: 'todo',
    dataVencimento: '2026-12-16',
    horaMinutos: null,
    estimativaMinutos: 30,
    progresso: 0,
    checklist: [],
    anotacao: '',
    prioridade: 2,
    ...p,
  }
}

describe('Onda 1 - Medicamentos 2.0', () =>
{
  const meds: Medicamento[] = [
    { id: 1, nome: 'Venvanse', horario: '08:00', tomado: true, regime: 'fixo', estoqueAtual: 4, unidadesPorDose: 1, custoCaixa: 320, alertaDias: 5 },
    { id: 2, nome: 'Vitamina D', horario: '09:00', tomado: false, regime: 'fixo', estoqueAtual: 20, unidadesPorDose: 1, custoCaixa: 40 },
    { id: 3, nome: 'Dipirona', horario: '00:00', tomado: false, regime: 'sos' },
  ]

  it('ignora SOS na contagem de adesão e valida draft SOS sem horário fixo', () =>
  {
    expect(medsTakenCount(meds)).toBe(1)
    expect(medsAdherencePct(meds)).toBe(50)
    expect(validateMedDraft({ nome: 'Dipirona', horario: '', regime: 'sos' })).toBeNull()
  })

  it('lê estado diário com hora real e status pulado', () =>
  {
    const logs: MedicamentoDoseLog[] = [
      { medId: 1, data: '2026-12-16', status: 'tomado', tomadoEmMinutos: 8 * 60 + 23 },
      { medId: 2, data: '2026-12-16', status: 'pulado', tomadoEmMinutos: null },
    ]
    expect(formatMedMinutes(8 * 60 + 23)).toBe('08:23')
    expect(medDayState(meds[0]!, logs, '2026-12-16')).toEqual({ status: 'tomado', tomadoEmMinutos: 503 })
    expect(medDayState(meds[1]!, logs, '2026-12-16')).toEqual({ status: 'pulado', tomadoEmMinutos: null })
  })

  it('gera alerta de reposição e reserva custo no mês quando estoque vence no horizonte', () =>
  {
    const alerts = medsRefillAlerts(meds)
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toMatchObject({ diasRestantes: 4, custoPrevisto: 320, tarefaTitulo: 'Comprar Venvanse' })
    expect(medsCommittedMonthCost(meds, 15)).toBe(320)
    expect(medsCommittedMonthCost(meds, 25)).toBe(360)
  })
})

describe('Onda 1 - Sinais físicos, Ciclo e Capacidade do Dia', () =>
{
  it('alterna intensidade de sinal físico e conta sinais fortes', () =>
  {
    const s1 = nextSignalIntensity(null)
    const s2 = nextSignalIntensity(s1)
    const s3 = nextSignalIntensity(s2)
    expect([s1, s2, s3]).toEqual([1, 2, null])
    expect(strongSignalsCount({ dor_cabeca: 2, fadiga_fisica: 1, nevoa_mental: 2 })).toBe(2)
  })

  it('calcula fase do ciclo e janela sensível de forma determinística', () =>
  {
    const entries = [
      { inicio: '2026-10-22', fim: '2026-10-26' },
      { inicio: '2026-11-19', fim: '2026-11-23' },
    ]
    const pre = computeCycleStats(entries, '2026-12-15')
    expect(pre.cicloMedioDias).toBe(28)
    expect(pre.fase).toBe('pre_menstrual')
    expect(pre.janelaSensivel).toBe(true)

    const folicular = computeCycleStats(entries, '2026-11-26')
    expect(folicular.fase).toBe('folicular')
    expect(folicular.janelaSensivel).toBe(false)
  })

  it('avalia capacidade reduzida e escolhe tarefas flexíveis excedentes para adiar', () =>
  {
    const cap = evaluateDayCapacity({ sonoHoras: 4.5, humor: 3, sinaisFortes: 1, janelaSensivelCiclo: true })
    expect(cap.nivel).toBe('reduzida')
    expect(cap.limiteEssenciais).toBe(2)

    const list = [
      task('fixa', { horaMinutos: 9 * 60, prioridade: 2 }),
      task('p1', { prioridade: 1 }),
      task('p3', { prioridade: 3 }),
      task('p2', { prioridade: 2 }),
    ]
    const { keep, defer } = pickTasksToDeferOnLowCapacity(list, cap.limiteEssenciais)
    expect(keep.map((t) => t.id)).toEqual(['fixa', 'p1'])
    expect(defer.map((t) => t.id)).toEqual(['p2', 'p3'])
  })

  it('falaDoAxel reflete capacidade reduzida e dose pendente sem quebrar ordem', () =>
  {
    expect(
      falaDoAxel({ atrasadas: 0, feitas: 0, total: 3, humor: 3, proxima: null, capacidade: 'reduzida', resumoCapacidade: '5h de sono — hoje pede só o essencial.' }),
    ).toBe('5h de sono — hoje pede só o essencial.')
    expect(
      falaDoAxel({ atrasadas: 0, feitas: 0, total: 3, humor: 3, proxima: null, remedioPendente: 'Venvanse às 08:00' }),
    ).toBe('Hora do remédio: Venvanse às 08:00. Toque para marcar.')
  })

  it('lifePatterns detecta correlações com sinais fortes e janela do ciclo', () =>
  {
    const s: LifeSeries = {
      sleep: {},
      water: {},
      workout: {},
      mood: {},
      spend: {},
      tasksDone: {},
      strongSignals: {},
      cycleSensitive: {},
    }
    for (let i = 1; i <= 12; i += 1)
    {
      const d = `2026-11-${String(i).padStart(2, '0')}`
      const sens = i % 2 === 0
      s.cycleSensitive![d] = sens ? 1 : 0
      s.strongSignals![d] = sens ? 1 : 0
      s.mood[d] = sens ? 2 : 4
    }
    const patterns = findLifePatterns(s)
    expect(patterns.some((p) => p.id === 'ciclo-sensivel:mood')).toBe(true)
    expect(patterns.some((p) => p.id === 'sinal-forte:mood')).toBe(true)
  })

  it('gera relatório clínico de 1 página sem diagnóstico', () =>
  {
    const text = buildHealthConsultationText({
      fromIso: '2026-11-16',
      toIso: '2026-12-16',
      nome: 'Mariana',
      medicamentos: [{ id: 1, nome: 'Venvanse', horario: '08:00', tomado: true }],
      medLogsByDay: { '2026-12-16': [{ medId: 1, data: '2026-12-16', status: 'tomado', tomadoEmMinutos: 495 }] },
      sleepHours: { '2026-12-16': 7.5 },
      humor: [{ id: 1, data: '2026-12-16', humor: 4 }],
      signalsByDay: { '2026-12-16': { nevoa_mental: 1 } },
      cycleEnabled: true,
      cycleEntries: [{ inicio: '2026-12-01', fim: '2026-12-05' }],
    })
    const html = buildHealthConsultationHtml({
      fromIso: '2026-11-16',
      toIso: '2026-12-16',
      nome: 'Mariana',
      medicamentos: [{ id: 1, nome: 'Venvanse', horario: '08:00', tomado: true }],
      medLogsByDay: { '2026-12-16': [{ medId: 1, data: '2026-12-16', status: 'tomado', tomadoEmMinutos: 495 }] },
      sleepHours: { '2026-12-16': 7.5 },
      humor: [{ id: 1, data: '2026-12-16', humor: 4 }],
      signalsByDay: { '2026-12-16': { nevoa_mental: 1 } },
    })
    expect(text).toContain('Venvanse (08:00): 1 tomadas, 0 puladas')
    expect(text).toContain('Não substitui avaliação clínica')
    expect(html).toContain('Resumo de acompanhamento diário')
    expect(html).toContain('08:15')
  })
})
