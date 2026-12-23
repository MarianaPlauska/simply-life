import { describe, expect, it } from 'vitest'
import { centavosDoValorDigitado, parseExpenseQuick } from '../expenseQuick'

describe('parseExpenseQuick', () =>
{
  it('lê o valor do jeito que se escreve no Brasil', () =>
  {
    expect(parseExpenseQuick('café 12,50')).toEqual({ titulo: 'café', valor: 12.5 })
    expect(parseExpenseQuick('12.5 uber')).toEqual({ titulo: 'uber', valor: 12.5 })
    expect(parseExpenseQuick('Mercado 500')).toEqual({ titulo: 'Mercado', valor: 500 })
    expect(parseExpenseQuick('Mercado 1.250,00')).toEqual({ titulo: 'Mercado', valor: 1250 })
    expect(parseExpenseQuick('Aluguel 1.450')).toEqual({ titulo: 'Aluguel', valor: 1450 })
    expect(parseExpenseQuick('Mercado R$ 400')).toEqual({ titulo: 'Mercado', valor: 400 })
    expect(parseExpenseQuick('mercado 400 reais')).toEqual({ titulo: 'mercado', valor: 400 })
  })

  it('com mais de um número, vale o que tem R$ ou o último', () =>
  {
    expect(parseExpenseQuick('2 pizzas 45')).toEqual({ titulo: '2 pizzas', valor: 45 })
    expect(parseExpenseQuick('R$ 30 presente 2 amigos')).toEqual({ titulo: 'presente 2 amigos', valor: 30 })
  })

  it('sem valor não lê', () =>
  {
    expect(parseExpenseQuick('mercado')).toBeNull()
    expect(parseExpenseQuick('')).toBeNull()
  })
})

describe('centavosDoValorDigitado', () =>
{
  it('ponto ou vírgula decimal dão o mesmo valor', () =>
  {
    expect(centavosDoValorDigitado('400.00')).toBe(40000)
    expect(centavosDoValorDigitado('400,00')).toBe(40000)
    expect(centavosDoValorDigitado('48.5')).toBe(4850)
    expect(centavosDoValorDigitado('48,50')).toBe(4850)
    expect(centavosDoValorDigitado('500')).toBe(50000)
  })

  it('milhar com ponto e com R$', () =>
  {
    expect(centavosDoValorDigitado('1.250,00')).toBe(125000)
    expect(centavosDoValorDigitado('1.250')).toBe(125000)
    expect(centavosDoValorDigitado('R$ 2.890,10')).toBe(289010)
  })

  it('vazio, zero ou texto não é valor', () =>
  {
    expect(centavosDoValorDigitado('')).toBeNull()
    expect(centavosDoValorDigitado('0')).toBeNull()
    expect(centavosDoValorDigitado('abc')).toBeNull()
  })
})
