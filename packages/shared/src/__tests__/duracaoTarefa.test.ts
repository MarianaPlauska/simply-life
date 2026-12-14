import { describe, expect, it } from 'vitest'
import { minutosDaTarefa, MINUTOS_SEM_ESTIMATIVA, type MobileTask } from '../tasks'
import { tarefaComoBloco } from '../meuMundo'
import { agendaLoad } from '../workReports'
import { resumoPorOrigem } from '../integrations/parceiros'

function tarefa(p: Partial<MobileTask>): MobileTask
{
  return {
    id: 't1',
    titulo: 'Relatório',
    status: 'todo',
    dataVencimento: '2026-12-15',
    horaMinutos: 10 * 60,
    estimativaMinutos: 0,
    progresso: 0,
    checklist: [],
    anotacao: '',
    prioridade: 2,
    ...p,
  }
}

describe('minutos da tarefa', () =>
{
  it('usa a estimativa quando existe', () =>
  {
    expect(minutosDaTarefa(tarefa({ estimativaMinutos: 90 }))).toBe(90)
  })

  it('30 min só quando não há estimativa', () =>
  {
    expect(MINUTOS_SEM_ESTIMATIVA).toBe(30)
    expect(minutosDaTarefa(tarefa({ estimativaMinutos: 0 }))).toBe(30)
  })

  it('Meu Mundo: tarefa com hora respeita a estimativa', () =>
  {
    expect(tarefaComoBloco(tarefa({ estimativaMinutos: 120 })).duracaoMinutos).toBe(120)
    expect(tarefaComoBloco(tarefa({ estimativaMinutos: 0 })).duracaoMinutos).toBe(30)
  })

  it('carga do dia soma a estimativa real e 30 nas sem estimativa', () =>
  {
    const [dia] = agendaLoad({
      tasks: [tarefa({ id: 'a', estimativaMinutos: 240 }), tarefa({ id: 'b', estimativaMinutos: 0 })],
      events: [],
      days: 1,
      today: '2026-12-15',
    })
    expect(dia!.taskMin).toBe(270)
  })

  it('De fora: minutos de hoje seguem a mesma regra', () =>
  {
    const [r] = resumoPorOrigem(
      [
        tarefa({ id: 'a', origem: 'orbis', estimativaMinutos: 45 }),
        tarefa({ id: 'b', origem: 'orbis', estimativaMinutos: 0 }),
      ],
      '2026-12-15',
    )
    expect(r!.minutosHoje).toBe(75)
  })
})
