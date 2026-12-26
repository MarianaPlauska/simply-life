import { describe, expect, it } from 'vitest'
import { anosDisponiveisRetrospectiva, calcularRetrospectivaAno } from '../retrospectivaAno'

describe('retrospectivaAno', () =>
{
  it('consolida dinheiro, tarefas e saúde do ano inteiro', () =>
  {
    const r = calcularRetrospectivaAno({
      ano: 2026,
      finance: [
        { id: '1', titulo: 'Salário Jan', valor: 4000, categoria: 'outros', data: '2026-01-05', tipo: 'receita' },
        { id: '2', titulo: 'Aluguel Jan', valor: 1400, categoria: 'habitacao', data: '2026-01-10', tipo: 'despesa' },
        { id: '3', titulo: 'Salário Dez', valor: 4500, categoria: 'outros', data: '2026-12-05', tipo: 'receita' },
        { id: '4', titulo: 'Viagem fim de ano', valor: 2100, categoria: 'lazer', data: '2026-12-20', tipo: 'despesa' },
        { id: '5', titulo: 'Mercado Dez', valor: 800, categoria: 'alimentacao', data: '2026-12-12', tipo: 'despesa' },
        // transferência interna não entra
        { id: '6', titulo: 'Transf', valor: 900, categoria: 'outros', data: '2026-06-01', tipo: 'despesa', transferPairId: 'p1' },
        // outro ano não entra
        { id: '7', titulo: 'Antigo', valor: 999, categoria: 'outros', data: '2025-11-10', tipo: 'despesa' },
      ],
      tasks: [
        {
          id: 't1',
          titulo: 'Fechar relatório',
          status: 'done',
          dataVencimento: '2026-03-10',
          concluidoEm: '2026-03-10T14:00:00Z',
          horaMinutos: null,
          estimativaMinutos: 60,
          progresso: 1,
          checklist: [],
          anotacao: '',
          prioridade: 1,
        },
        {
          id: 't2',
          titulo: 'Dentista',
          status: 'done',
          dataVencimento: '2026-03-11',
          concluidoEm: '2026-03-11T10:00:00Z',
          horaMinutos: null,
          estimativaMinutos: 30,
          progresso: 1,
          checklist: [],
          anotacao: '',
          prioridade: 2,
        },
      ],
      humor: [
        { id: 1, data: '2026-03-10', humor: 4 },
        { id: 2, data: '2026-03-12', humor: 5 },
      ],
      workouts: [
        {
          id: 'w1',
          title: 'Treino A',
          startedAt: '2026-03-12T08:00:00Z',
          finishedAt: '2026-03-12T09:00:00Z',
          exercises: [],
        },
      ],
      aguaPorDia: [
        { data: '2026-03-10', valor: 10 },
        { data: '2026-03-11', valor: 8 },
      ],
      mlPorCopo: 250,
      metaAguaCopos: 10,
      trilhasHabitos: [
        { title: 'Leitura', marked: ['2026-03-10', '2026-03-11', '2026-03-12'] },
      ],
    })

    expect(r.temDados).toBe(true)
    expect(r.dinheiro.entrou).toBe(8500)
    expect(r.dinheiro.saiu).toBe(4300)
    expect(r.dinheiro.saldo).toBe(4200)
    expect(r.dinheiro.taxaGuardadaPct).toBe(49)
    expect(r.dinheiro.mesMaisCaro).toEqual({ mes: 12, nome: 'Dezembro', valor: 2900 })
    expect(r.dinheiro.maiorGasto?.titulo).toBe('Viagem fim de ano')
    expect(r.dinheiro.categorias[0].categoria).toBe('lazer')

    expect(r.tarefas.concluidas).toBe(2)
    expect(r.tarefas.horasConcluidas).toBe(1.5)
    expect(r.tarefas.prioridadeAltaConcluidas).toBe(1)
    expect(r.tarefas.mesMaisProdutivo).toEqual({ mes: 3, nome: 'Março', concluidas: 2 })

    expect(r.saude.treinos).toBe(1)
    expect(r.saude.litrosAgua).toBe(4.5)
    expect(r.saude.diasMetaAgua).toBe(1)
    expect(r.saude.humorMedio).toBe(4.5)
    expect(r.saude.maiorSequencia).toBe(3)
    expect(r.saude.principaisHabitos[0]).toEqual({ titulo: 'Leitura', dias: 3 })
  })

  it('lista anos disponíveis em ordem decrescente incluindo o ano atual', () =>
  {
    const anos = anosDisponiveisRetrospectiva(
      {
        finance: [{ id: '1', titulo: 'x', valor: 10, categoria: 'outros', data: '2024-05-01', tipo: 'despesa' }],
        tasks: [],
      },
      2026,
    )
    expect(anos).toEqual([2026, 2024])
  })
})
