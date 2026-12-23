import { describe, expect, it } from 'vitest'
import { cargaDoKanban, isoValido, normalizarTriagem } from '../diarioTriagem'

const HOJE = '2026-12-23'

describe('cargaDoKanban', () =>
{
  it('conta só abertas, por dia, separando atrasadas e sem data', () =>
  {
    const carga = cargaDoKanban([
      { dataVencimento: '2026-12-24', status: 'todo' },
      { dataVencimento: '2026-12-24T10:00:00', status: 'doing' },
      { dataVencimento: '2026-12-24', status: 'done' },
      { dataVencimento: '2026-12-20', status: 'todo' },
      { dataVencimento: null, status: 'todo' },
      { dataVencimento: '2027-02-01', status: 'todo' },
    ], HOJE)
    expect(carga).toEqual({ porDia: { '2026-12-24': 2 }, atrasadas: 1, semData: 1 })
  })
})

describe('normalizarTriagem', () =>
{
  it('aceita o exemplo do Diário', () =>
  {
    const out = normalizarTriagem({
      tarefas: [
        { titulo: 'Revisar exames do plano', dataSugerida: '2026-12-25', coluna: 'fazer', justificativaCurta: 'Dia 24 já tem 6 tarefas; dia 25 está livre.' },
        { titulo: 'Trocar filtro de água', dataSugerida: '2026-12-26', coluna: 'fazer', justificativaCurta: 'Sem prazo crítico.' },
      ],
      gastos: [{ descricao: 'Farmácia', valorCentavos: 4850, categoria: 'saude', data: '2026-12-23' }],
    }, HOJE)
    expect(out.tarefas).toHaveLength(2)
    expect(out.tarefas[0]).toMatchObject({ dataSugerida: '2026-12-25', coluna: 'todo' })
    expect(out.gastos).toEqual([{ descricao: 'Farmácia', valorCentavos: 4850, categoria: 'saude', data: '2026-12-23' }])
  })

  it('descarta valor quebrado, negativo, zero ou em texto', () =>
  {
    const out = normalizarTriagem({
      gastos: [
        { descricao: 'A', valorCentavos: 48.5, data: HOJE },
        { descricao: 'B', valorCentavos: -100, data: HOJE },
        { descricao: 'C', valorCentavos: 0, data: HOJE },
        { descricao: 'D', valorCentavos: '4850', data: HOJE },
        { descricao: '', valorCentavos: 100, data: HOJE },
        { descricao: 'E', valorCentavos: 1200, categoria: 'xyz', data: '2027-01-10' },
      ],
    }, HOJE)
    expect(out.gastos).toEqual([{ descricao: 'E', valorCentavos: 1200, categoria: 'outros', data: HOJE }])
  })

  it('data passada, inválida ou ausente na tarefa vira sem data; sem título é descartada', () =>
  {
    const out = normalizarTriagem({
      tarefas: [
        { titulo: 'X', dataSugerida: '2026-12-01' },
        { titulo: 'Y', dataSugerida: '2026-02-30' },
        { titulo: '  ', dataSugerida: '2026-12-24' },
        { titulo: 'Z', coluna: 'doing' },
      ],
    }, HOJE)
    expect(out.tarefas.map((t) => [t.titulo, t.dataSugerida, t.coluna])).toEqual([['X', null, 'todo'], ['Y', null, 'todo'], ['Z', null, 'doing']])
  })

  it('resposta que não é objeto vira listas vazias', () =>
  {
    expect(normalizarTriagem(null, HOJE)).toEqual({ tarefas: [], gastos: [] })
    expect(normalizarTriagem('oi', HOJE)).toEqual({ tarefas: [], gastos: [] })
  })

  it('isoValido recusa dia que não existe', () =>
  {
    expect(isoValido('2026-02-28')).toBe(true)
    expect(isoValido('2026-02-29')).toBe(false)
    expect(isoValido('26-02-01')).toBe(false)
  })
})
