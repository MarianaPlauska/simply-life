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

  it('Tab S10 16:10 paisagem usa as duas colunas e o detalhe ao lado', () =>
  {
    for (const [w, h] of [[1056, 660], [1152, 720], [1280, 800], [1408, 880]] as const)
    {
      const l = layoutDaTela(w, h, w - 256)
      expect(l.classe).toBe('tablet-landscape')
      expect(l.colunasInicio).toBe(2)
      expect(l.listaComDetalhe).toBe(true)
      expect(l.folhaCentral).toBe(true)
      expect(l.folhaLargura).toBe(560)
    }
  })

  it('Tab S10 16:10 retrato não estica a folha nem abre o detalhe ao lado', () =>
  {
    for (const [w, h] of [[720, 1152], [800, 1280]] as const)
    {
      const conteudo = w >= 768 ? w - 76 : w
      const l = layoutDaTela(w, h, conteudo)
      expect(l.classe).toBe('tablet')
      expect(l.listaComDetalhe).toBe(false)
      expect(l.folhaCentral).toBe(true)
      expect(l.folhaLargura).toBe(560)
    }
  })
})
