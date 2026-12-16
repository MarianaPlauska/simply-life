import { describe, expect, it } from 'vitest'
import { lerTexto, normalizarEntradaExterna } from '../../../../api/_lib/entradaExterna.js'
import { parseEntrada } from '../entryParse'
import { searchEverything } from '../globalSearch'
import {
  MUNDO_JANELA_PADRAO,
  agendaDoPeriodo,
  detectPurchaseTask,
  resumoDia,
  tarefasComoOcorrencias,
} from '../meuMundo'
import { DEFAULT_PLAYABLE_ROUTINES, estimatedFinishHHMM, routineTotalMinutes } from '../playableRoutine'
import { comMarcas, metaDaTarefa, nextElasticDueIso, textoSemMarcas } from '../taskOccurrence'
import type { MobileTask } from '../tasks'

const REF = new Date(2026, 11, 13, 21, 0, 0)
const HOJE = '2026-12-13'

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

describe('Onda 3 - Recorrência elástica pós-conclusão', () =>
{
  it('lê "a cada N dias", "de N em N dias" e "a cada N semanas" no app e no servidor', () =>
  {
    const f1 = 'trocar lençol a cada 10 dias'
    const a1 = parseEntrada(f1, REF)
    const s1 = lerTexto(f1, HOJE)
    expect(a1.intervalDays).toBe(10)
    expect(a1.titulo).toBe('trocar lençol')
    expect(a1.chips.find((c) => c.id === 'repeat')?.label).toBe('A cada 10 dias')
    expect(s1.intervalDays).toBe(10)

    const ext = normalizarEntradaExterna({ source: 'casa', title: 'Limpar filtro de 15 em 15 dias' }, { hoje: HOJE })
    expect(ext.ok && ext.row.notas_locais).toContain('INTERVALO_DIAS:15')

    expect(parseEntrada('regar plantas a cada 2 semanas', REF).intervalDays).toBe(14)
  })

  it('não quebra recorrência semanal fixa quando houver dia da semana', () =>
  {
    const lido = parseEntrada('inglês toda terça a cada 2 semanas', REF)
    expect(lido.weekdays).toEqual(['TU'])
    expect(lido.intervalDays).toBeNull()
  })

  it('preserva INTERVALO_DIAS nas marcas ocultas e calcula próximo vencimento após conclusão', () =>
  {
    const orig = 'trocar esponja\nINTERVALO_DIAS:7'
    expect(textoSemMarcas(orig)).toBe('trocar esponja')
    expect(metaDaTarefa(orig).intervalDays).toBe(7)
    expect(metaDaTarefa(comMarcas('trocar esponja nova', orig)).intervalDays).toBe(7)
    expect(nextElasticDueIso('2026-12-16', 7)).toBe('2026-12-23')
  })
})

describe('Onda 3 - Meu Mundo unificado e detecção de tarefa de compra', () =>
{
  it('projeta ocorrências RRULE na grade do Meu Mundo e usa janela unificada quando passada', () =>
  {
    const ac = task('ac', {
      titulo: 'Academia',
      dataVencimento: '2026-12-14',
      horaMinutos: 7 * 60,
      anotacao: 'RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR',
    })
    const occ = tarefasComoOcorrencias([ac], '2026-12-14', '2026-12-20')
    expect(occ.map((o) => o.dia)).toEqual(['2026-12-14', '2026-12-16', '2026-12-18'])

    const tudo = agendaDoPeriodo([], [], [ac], '2026-12-14', '2026-12-14')
    const r = resumoDia('2026-12-14', tudo, [], MUNDO_JANELA_PADRAO)
    expect(r.livre).toEqual({ inicio: 8 * 60, fim: 22 * 60 })
  })

  it('detecta tarefa de compra ou farmácia para fechar loop na Carteira', () =>
  {
    expect(detectPurchaseTask(task('m', { titulo: 'Passar no mercado', checklist: [{ id: '1', texto: 'queijo', feito: true }] })))
      .toEqual({ isPurchase: true, categoria: 'alimentacao', sugestaoTitulo: 'Mercado' })
    expect(detectPurchaseTask(task('f', { titulo: 'Ir na farmácia' })))
      .toEqual({ isPurchase: true, categoria: 'saude', sugestaoTitulo: 'Farmácia' })
    expect(detectPurchaseTask(task('x', { titulo: 'Enviar relatório' })).isPurchase).toBe(false)
  })
})

describe('Ondas 3 e 4 - Player de rotina e Busca Global', () =>
{
  it('calcula duração total e hora prevista de término', () =>
  {
    const manha = DEFAULT_PLAYABLE_ROUTINES[0]!
    expect(routineTotalMinutes(manha.passos)).toBe(30)
    expect(estimatedFinishHHMM(new Date(2026, 11, 16, 7, 30, 0), 30 * 60)).toBe('08:00')
  })

  it('busca unificada encontra tarefas, gastos, anotações e diário sem acento', () =>
  {
    const hits = searchEverything('farmacia', {
      tasks: [task('1', { titulo: 'Passar na farmácia' })],
      finance: [{ id: 'f1', titulo: 'Droga Raia Farmacia', valor: 45, categoria: 'saude', data: '2026-12-16', tipo: 'despesa' }],
      notes: [{ id: 'n1', titulo: 'Receita', conteudo: 'Comprar na farmácia da esquina' }],
      humor: [{ id: 1, data: '2026-12-16', humor: 4, nota: 'Passei na farmacia cedo' }],
    })
    expect(hits.map((h) => h.kind).sort()).toEqual(['finance', 'health', 'note', 'task'])
  })
})
