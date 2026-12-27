import { describe, expect, it } from 'vitest'
import { avisoManha, avisoNoite, avisoSemana, avisoTarde, cadencePlan, type CadenceInput } from '../cadenceNotices'
import type { MobileTask } from '../tasks'

function tarefa(p: Partial<MobileTask>): MobileTask
{
  return {
    id: 't',
    titulo: 'Mercado',
    status: 'todo',
    dataVencimento: '2026-11-10',
    horaMinutos: null,
    estimativaMinutos: 30,
    progresso: 0,
    checklist: [],
    anotacao: '',
    prioridade: 2,
    ...p,
  }
}

const vazio: CadenceInput = { tarefas: [], ocorrencias: [] }

describe('cadenceNotices', () =>
{
  const input: CadenceInput = {
    tarefas: [
      tarefa({ id: '1', titulo: 'Academia', horaMinutos: 7 * 60 }),
      tarefa({ id: '2', titulo: 'Mercado' }),
      tarefa({ id: '3', titulo: 'Ligar mãe', horaMinutos: 18 * 60 }),
      tarefa({ id: '4', titulo: 'Feita', status: 'done', concluidoEm: '2026-11-04T15:00:00Z' }),
      tarefa({ id: '5', titulo: 'Dentista', dataVencimento: '2026-11-11', horaMinutos: 14 * 60 + 30 }),
    ],
    ocorrencias: [],
    livre: { '2026-11-11': { inicio: 15 * 60, fim: 17 * 60 } },
  }

  it('manha, tarde e noite com o que a pessoa tem', () =>
  {
    const manha = avisoManha('2026-11-10', input)!
    expect(manha).toContain('3 coisas')
    expect(manha).toContain('Academia às 7h')
    const tarde = avisoTarde('2026-11-10', input)!
    expect(tarde).toContain('Ligar mãe')
    const noite = avisoNoite('2026-11-11', input)!
    expect(noite).toContain('Amanhã: 1 coisa, livre das 15h às 17h; a primeira é Dentista às 14h30.')
    expect(avisoManha('2026-11-12', input)).toBeNull()
  })

  it('nada de cobranca nem palavra de alarme', () =>
  {
    for (let d = 1; d <= 7; d++)
    {
      const dia = `2026-11-1${d}`
      const textos = [avisoManha(dia, input), avisoTarde(dia, input), avisoNoite(dia, input)].filter(Boolean).join(' ')
      expect(textos).not.toMatch(/atrasad|urgente|não esqueça|!/i)
    }
  })

  it('o texto muda de um dia para o outro', () =>
  {
    const varias = { ...input, tarefas: [1, 2, 3].flatMap((d) => [
      tarefa({ id: `a${d}`, titulo: 'Academia', horaMinutos: 7 * 60, dataVencimento: `2026-11-1${d}` }),
      tarefa({ id: `b${d}`, titulo: 'Mercado', dataVencimento: `2026-11-1${d}` }),
    ]) }
    const frases = new Set(['2026-11-11', '2026-11-12', '2026-11-13'].map((d) => avisoManha(d, varias)))
    expect(frases.size).toBeGreaterThan(1)
  })

  it('tarde com o dia fechado reconhece o que foi feito', () =>
  {
    const fechado = { ...vazio, tarefas: [tarefa({ id: 'x', status: 'done', concluidoEm: new Date(2026, 10, 12, 11).toISOString() })] }
    expect(avisoTarde('2026-11-12', fechado)).toMatch(/1 (feita|tarefa feita)/)
    expect(avisoNoite('2026-11-13', fechado)).toBe('Hoje: 1 feita. Amanhã está livre por enquanto. Bom descanso.')
  })

  it('a carta so aparece quando ha descoberta', () =>
  {
    expect(avisoTarde('2026-11-12', vazio)).toBeNull()
    expect(avisoTarde('2026-11-12', { ...vazio, descoberta: 'Nos dias com treino, você dorme melhor.' }))
      .toBe('O AXEL notou uma coisa: Nos dias com treino, você dorme melhor.')
  })

  it('tres horarios fixos, so com conteudo real', () =>
  {
    const plan = cadencePlan('batch3', new Date(2026, 10, 10, 10, 0), input)
    expect(plan.map((n) => n.key)).toEqual(['2026-11-10-15', '2026-11-10-21', '2026-11-11-9'])
    expect(plan.some((n) => n.body.startsWith('Quando quiser'))).toBe(false)
    expect(cadencePlan('batch3', new Date(2026, 10, 12, 8, 0), vazio)).toEqual([])
  })

  it('um por dia: manha, ou a noite quando o dia esta vazio; segunda e o resumo', () =>
  {
    const plan = cadencePlan('once', new Date(2026, 10, 10, 8, 0), input)
    expect(plan.map((n) => n.key)).toEqual(['2026-11-10-9', '2026-11-11-9', '2026-11-16-9'])
    const segunda = cadencePlan('once', new Date(2026, 10, 15, 20, 0), input)
    expect(segunda.find((n) => n.key === '2026-11-16-9')?.title).toBe('Sua semana')
    expect(avisoSemana('2026-11-09', input)).toBe(
      'Semana passada: 1 tarefa concluída. Esta semana: 4 coisas no plano, a primeira é Academia na terça às 7h.',
    )
    expect(cadencePlan('off', new Date(), input)).toEqual([])
  })
})
