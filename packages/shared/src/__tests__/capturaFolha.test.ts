import { describe, expect, it } from 'vitest'
import { copoAlvo, copoExtra, gastoTemDuracao, modosDaAba, tomDoLimite } from '../capturaFolha'

describe('copoAlvo', () =>
{
  it('marca o copo tocado e desfaz no último cheio', () =>
  {
    expect(copoAlvo(1, 3, 5)).toBe(3)
    expect(copoAlvo(3, 3, 5)).toBe(2)
    expect(copoAlvo(0, 1, 5)).toBe(1)
  })

  it('não passa de 0 nem da meta', () =>
  {
    expect(copoAlvo(0, 0, 5)).toBe(0)
    expect(copoAlvo(1, 1, 5)).toBe(0)
    expect(copoAlvo(5, 9, 5)).toBe(5)
    expect(copoAlvo(2, 2, 0)).toBe(0)
  })

  it('copo extra passa da meta e para no teto', () =>
  {
    expect(copoExtra(5, 5)).toBe(6)
    expect(copoExtra(24, 5)).toBe(25)
    expect(copoExtra(25, 5)).toBe(25)
  })
})

describe('tomDoLimite', () =>
{
  it('avisa em 80% e estoura acima de 100%', () =>
  {
    expect(tomDoLimite(79, 100)).toBe('ok')
    expect(tomDoLimite(80, 100)).toBe('atencao')
    expect(tomDoLimite(100, 100)).toBe('atencao')
    expect(tomDoLimite(101, 100)).toBe('estouro')
  })

  it('sem limite, qualquer valor estoura', () =>
  {
    expect(tomDoLimite(0, 0)).toBe('ok')
    expect(tomDoLimite(10, 0)).toBe('estouro')
  })
})

describe('modosDaAba', () =>
{
  it('separa início, tarefas, carteira e saúde', () =>
  {
    expect(modosDaAba('index')).toEqual(['despejar', 'tarefa', 'gasto', 'nota'])
    expect(modosDaAba('kanban')).toEqual(['tarefa', 'despejar'])
    expect(modosDaAba('financeiro')).toEqual(['gasto'])
    expect(modosDaAba('saude')).toEqual(['nota'])
  })

  it('gasto não carrega duração de tarefa', () =>
  {
    expect(gastoTemDuracao('gasto')).toBe(false)
    expect(gastoTemDuracao('tarefa')).toBe(true)
    expect(modosDaAba('financeiro').includes('tarefa')).toBe(false)
  })
})
