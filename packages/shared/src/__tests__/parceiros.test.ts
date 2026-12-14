import { describe, expect, it } from 'vitest'
import { cargaDaSemana, nomeDaOrigem, origemExterna, resumoPorOrigem } from '../integrations/parceiros'
import type { MobileTask } from '../tasks'

const HOJE = '2026-12-13'

function t(id: string, extra: Partial<MobileTask>): MobileTask
{
  return {
    id,
    titulo: id,
    status: 'todo',
    dataVencimento: null,
    horaMinutos: null,
    estimativaMinutos: 30,
    progresso: 0,
    checklist: [],
    anotacao: '',
    prioridade: 2,
    ...extra,
  }
}

describe('origemExterna', () =>
{
  it('ignora origens internas', () =>
  {
    expect(origemExterna({ origem: 'mobile' })).toBeNull()
    expect(origemExterna({ origem: null })).toBeNull()
    expect(origemExterna({ origem: 'Orbis' })).toBe('orbis')
  })
})

describe('resumoPorOrigem', () =>
{
  it('soma abertas, atrasadas e minutos de hoje por app', () =>
  {
    const r = resumoPorOrigem([
      t('1', { origem: 'orbis', dataVencimento: HOJE, anotacao: 'DUR:90' }),
      t('2', { origem: 'orbis', dataVencimento: '2026-12-10' }),
      t('3', { origem: 'orbis', status: 'done', dataVencimento: HOJE }),
      t('4', { origem: 'mobile', dataVencimento: HOJE }),
      t('5', { origem: 'notas', dataVencimento: HOJE, estimativaMinutos: 0 }),
    ], HOJE)
    expect(r).toEqual([
      { source: 'orbis', nome: 'Orbis', abertas: 2, atrasadas: 1, minutosHoje: 90 },
      { source: 'notas', nome: 'Notas', abertas: 1, atrasadas: 0, minutosHoje: 30 },
    ])
  })

  it('nome conhecido ou o próprio source', () =>
  {
    expect(nomeDaOrigem('orbis')).toBe('Orbis')
    expect(nomeDaOrigem('gmail_imap')).toBe('Gmail')
    expect(nomeDaOrigem('trello')).toBe('Trello')
  })
})

describe('cargaDaSemana', () =>
{
  it('tarefa de fora conta como qualquer outra', () =>
  {
    const abertas = Array.from({ length: 13 }, (_, i) => t(String(i), { origem: 'orbis' }))
    expect(cargaDaSemana(abertas, [], HOJE)).toEqual({ pontos: 1, rotulo: 'Pede atenção' })
    expect(cargaDaSemana(abertas, [2, 2], HOJE).rotulo).toBe('Pesada')
    expect(cargaDaSemana([], [4], HOJE).rotulo).toBe('Tranquila')
  })

  it('três atrasadas somam um ponto', () =>
  {
    const atrasadas = ['2026-12-01', '2026-12-02', '2026-12-03'].map((d, i) => t(String(i), { dataVencimento: d }))
    expect(cargaDaSemana(atrasadas, [], HOJE).pontos).toBe(1)
  })
})
