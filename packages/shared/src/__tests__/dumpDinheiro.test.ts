import { describe, expect, it } from 'vitest'
import { cartaoDaFatura, lerDinheiroDump } from '../dumpDinheiro'
import { classifyDumpLine, diaJaPassado } from '../dumpCapture'

// domingo, 20 dez 2026
const ref = new Date(2026, 11, 20, 10, 0, 0)
const cards = [{ id: 'nu', nome: 'Nubank' }, { id: 'inter', nome: 'Inter Black' }]
const ler = (l: string) => lerDinheiroDump(l, { ref, cards })

describe('lerDinheiroDump', () =>
{
  it('receita no passado: "recebi 3500 reais dia 5" é o dia 5 de dezembro', () =>
  {
    expect(ler('recebi 3500 reais dia 5')).toMatchObject({ kind: 'receita', cents: 350000, data: '2026-12-05' })
  })

  it('salário com milhar sem "reais"', () =>
  {
    expect(ler('caiu o salário de 4.200')).toMatchObject({ kind: 'receita', titulo: 'Salário', cents: 420000, data: '2026-12-20' })
  })

  it('pagamento de fatura quita o cartão, sem virar gasto novo', () =>
  {
    expect(ler('paguei o cartão nubank no dia 10 e o valor era de 1200,50')).toMatchObject({
      kind: 'fatura',
      titulo: 'Fatura Nubank',
      cents: 120050,
      data: '2026-12-10',
      card: { id: 'nu' },
    })
    expect(ler('paguei a fatura do inter 900')).toMatchObject({ kind: 'fatura', card: { id: 'inter' } })
  })

  it('compra no cartão vai para o cartão', () =>
  {
    expect(ler('comprei tênis 300 no cartão nubank')).toMatchObject({ kind: 'gasto', titulo: 'Tênis', cents: 30000, card: { id: 'nu' } })
  })

  it('"paguei fulano e o valor era z" vira gasto com o nome limpo', () =>
  {
    expect(ler('paguei a Vitória e o valor era 80')).toMatchObject({ kind: 'gasto', titulo: 'Vitória', cents: 8000, card: null })
  })

  it('conta futura vira conta a pagar com vencimento', () =>
  {
    expect(ler('conta de luz 230 vence dia 15')).toMatchObject({ kind: 'conta', titulo: 'Conta de luz', cents: 23000, data: '2027-01-15', categoria: 'habitacao' })
  })

  it('tarefa sem dinheiro devolve nulo', () =>
  {
    expect(ler('comprar arroz')).toBeNull()
    expect(ler('tenho médico dia 08')).toBeNull()
  })
})

describe('cartaoDaFatura', () =>
{
  it('com um cartão só, "paguei a fatura" basta; sem verbo de pagar, não é fatura', () =>
  {
    expect(cartaoDaFatura('paguei a fatura 900', [cards[0]!])?.id).toBe('nu')
    expect(cartaoDaFatura('fatura do nubank vence dia 10', cards)).toBeNull()
  })
})

describe('diaJaPassado', () =>
{
  it('só volta o mês com verbo no passado e dia sem mês', () =>
  {
    expect(diaJaPassado('recebi 3500 dia 5', '2027-01-05', '2026-12-20')).toBe('2026-12-05')
    expect(diaJaPassado('salario cai dia 5', '2027-01-05', '2026-12-20')).toBe('2027-01-05')
    expect(diaJaPassado('paguei dia 31', '2027-01-31', '2026-02-10')).toBe('2026-01-31')
  })

  it('o leitor do Dump também usa', () =>
  {
    expect(classifyDumpLine('gastei 50 no mercado dia 18', { ref }).data).toBe('2026-12-18')
  })
})
