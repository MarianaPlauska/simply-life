import { describe, expect, it } from 'vitest'
import { avancarPasso, estenderFoco, focoAcabou, MAIS_MINUTOS_FOCO, passoAtual, textoDoPasso } from '../focoSessao'

const lista = [
  { id: 'a', texto: 'Abrir planilha', feito: true },
  { id: 'b', texto: 'Somar março', feito: false },
  { id: 'c', texto: 'Enviar', feito: false },
]

describe('passoAtual', () =>
{
  it('pega a primeira subtarefa não feita', () =>
  {
    expect(passoAtual(lista)?.id).toBe('b')
  })

  it('sem checklist ou tudo feito: nenhum passo', () =>
  {
    expect(passoAtual([])).toBeNull()
    expect(passoAtual([{ id: 'x', texto: 'x', feito: true }])).toBeNull()
  })
})

describe('textoDoPasso', () =>
{
  it('usa a subtarefa da vez', () =>
  {
    expect(textoDoPasso('Fechar mês', lista)).toBe('Somar março')
  })

  it('sem checklist cai no primeiro passo mínimo do título', () =>
  {
    expect(textoDoPasso('Escrever relatório', [])).toBeTruthy()
    expect(textoDoPasso('Escrever relatório', [])).not.toBe('')
  })
})

describe('avancarPasso', () =>
{
  it('marca o atual e mostra o seguinte', () =>
  {
    const r = avancarPasso(lista)
    expect(r.feitoId).toBe('b')
    expect(r.proximo?.id).toBe('c')
    expect(r.checklist.map((c) => c.feito)).toEqual([true, true, false])
    expect(lista[1].feito).toBe(false)
  })

  it('último passo: marca e não sobra próximo', () =>
  {
    const r = avancarPasso(avancarPasso(lista).checklist)
    expect(r.feitoId).toBe('c')
    expect(r.proximo).toBeNull()
    expect(r.checklist.every((c) => c.feito)).toBe(true)
  })

  it('nada pendente: não muda', () =>
  {
    const feitas = [{ id: 'x', texto: 'x', feito: true }]
    const r = avancarPasso(feitas)
    expect(r).toEqual({ checklist: feitas, feitoId: null, proximo: null })
  })
})

describe('estenderFoco', () =>
{
  it('soma 10 min ao que falta e ao total', () =>
  {
    expect(estenderFoco(0, 1500)).toEqual({ remainingSec: MAIS_MINUTOS_FOCO * 60, durationSec: 1500 + 600 })
    expect(estenderFoco(120, 1500, 10)).toEqual({ remainingSec: 720, durationSec: 2100 })
  })

  it('total nunca fica menor que o que falta', () =>
  {
    expect(estenderFoco(300, 0, 10)).toEqual({ remainingSec: 900, durationSec: 900 })
  })
})

describe('focoAcabou', () =>
{
  it('acaba em zero', () =>
  {
    expect(focoAcabou(0)).toBe(true)
    expect(focoAcabou(1)).toBe(false)
  })
})
