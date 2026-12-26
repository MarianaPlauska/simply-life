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
      orientacao: 'portrait',
      tabletRetrato: false,
      colunasInicio: 1,
      listaComDetalhe: false,
      folhaCentral: false,
      folhaLargura: 390,
      larguraConteudo: 560,
      paddingHorizontal: 20,
    })
  })

  it('Tab S10 retrato (660..924): uma coluna de 720, padding 24, detalhe em outra tela', () =>
  {
    for (const [w, h] of [[660, 1056], [720, 1152], [800, 1280], [924, 1480]] as const)
    {
      const conteudo = w >= 768 ? w - 68 : w
      const l = layoutDaTela(w, h, conteudo)
      expect(l.classe).toBe('tablet')
      expect(l.orientacao).toBe('portrait')
      expect(l.tabletRetrato).toBe(true)
      expect(l.colunasInicio).toBe(1)
      expect(l.larguraConteudo).toBe(720)
      expect(l.listaComDetalhe).toBe(false)
      expect(l.folhaCentral).toBe(true)
      expect(l.folhaLargura).toBe(560)
      expect(l.paddingHorizontal).toBe(24)
    }
  })

  it('tablet pequeno em pé (600×960) garante margem na folha', () =>
  {
    const l = layoutDaTela(600, 960)
    expect(l.tabletRetrato).toBe(true)
    expect(l.folhaLargura).toBe(552)
  })

  it('Tab S10 paisagem: lista e detalhe lado a lado', () =>
  {
    const l = layoutDaTela(1280, 800, 1280 - RAIL)
    expect(l.orientacao).toBe('landscape')
    expect(l.tabletRetrato).toBe(false)
    expect(l.colunasInicio).toBe(2)
    expect(l.listaComDetalhe).toBe(true)
  })

  it('Tab S10 16:10 paisagem usa as duas colunas e o detalhe ao lado', () =>
  {
    for (const [w, h] of [[1056, 660], [1152, 720], [1280, 800], [1408, 880]] as const)
    {
      const l = layoutDaTela(w, h, w - 256)
      expect(l.classe).toBe('tablet-landscape')
      expect(l.orientacao).toBe('landscape')
      expect(l.tabletRetrato).toBe(false)
      expect(l.colunasInicio).toBe(2)
      expect(l.larguraConteudo).toBe(1040)
      expect(l.listaComDetalhe).toBe(true)
      expect(l.folhaCentral).toBe(true)
      expect(l.folhaLargura).toBe(560)
    }
  })
})

describe('girar o tablet', () =>
{
  it('o mesmo aparelho troca de uma para duas colunas ao virar', () =>
  {
    const retrato = layoutDaTela(800, 1280, 800 - RAIL)
    const paisagem = layoutDaTela(1280, 800, 1280 - RAIL)
    expect([retrato.colunasInicio, paisagem.colunasInicio]).toEqual([1, 2])
    expect([retrato.listaComDetalhe, paisagem.listaComDetalhe]).toEqual([false, true])
    expect([retrato.tabletRetrato, paisagem.tabletRetrato]).toEqual([true, false])
  })

  it('celular deitado não abre duas colunas', () =>
  {
    expect(layoutDaTela(844, 390, 844 - RAIL).colunasInicio).toBe(1)
  })
})
