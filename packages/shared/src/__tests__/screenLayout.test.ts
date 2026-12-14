import { describe, expect, it } from 'vitest'
import { classeDeTela, layoutDaTela } from '../screenLayout'

const RAIL = 76

describe('classeDeTela', () =>
{
  it('celular é compact', () =>
  {
    expect(classeDeTela(390, 844)).toBe('compact')
    expect(classeDeTela(844, 390)).toBe('tablet')
  })

  it('Galaxy Tab S10 em retrato é tablet', () =>
  {
    expect(classeDeTela(800, 1280)).toBe('tablet')
    expect(classeDeTela(924, 1480)).toBe('tablet')
  })

  it('Galaxy Tab S10 em paisagem é tablet-landscape', () =>
  {
    expect(classeDeTela(1280, 800)).toBe('tablet-landscape')
    expect(classeDeTela(1480, 924)).toBe('tablet-landscape')
  })
})

describe('layoutDaTela', () =>
{
  it('celular: uma coluna, folha no rodapé, detalhe em outra tela', () =>
  {
    expect(layoutDaTela(390, 844)).toEqual({
      classe: 'compact',
      colunasInicio: 1,
      listaComDetalhe: false,
      folhaCentral: false,
      folhaLargura: 390,
    })
  })

  it('Tab S10 retrato: duas colunas na Início, detalhe ainda em outra tela', () =>
  {
    const l = layoutDaTela(800, 1280, 800 - RAIL)
    expect(l.colunasInicio).toBe(2)
    expect(l.listaComDetalhe).toBe(false)
    expect(l.folhaCentral).toBe(true)
    expect(l.folhaLargura).toBe(560)
  })

  it('Tab S10 paisagem: lista e detalhe lado a lado', () =>
  {
    const l = layoutDaTela(1280, 800, 1280 - RAIL)
    expect(l.colunasInicio).toBe(2)
    expect(l.listaComDetalhe).toBe(true)
  })

  it('tablet pequeno com pouco espaço útil fica em uma coluna', () =>
  {
    expect(layoutDaTela(640, 900, 640 - RAIL).colunasInicio).toBe(1)
  })
})
