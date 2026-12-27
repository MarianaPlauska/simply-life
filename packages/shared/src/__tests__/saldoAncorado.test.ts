import { describe, expect, it } from 'vitest'
import { ancorarSaldo, computeSaldoDisponivel } from '../financeAccounts'
import type { FinanceTx } from '../finance'

const ref = new Date('2026-12-20T12:00:00')
const tx = (id: string, data: string, valor: number, tipo: 'despesa' | 'receita' = 'despesa'): FinanceTx =>
  ({ id, titulo: id, valor, categoria: 'outros', data, tipo, formaPagamento: 'debito' }) as FinanceTx

describe('saldo ancorado numa data', () =>
{
  const antigos = [tx('a1', '2026-11-02', 300), tx('a2', '2026-11-10', 120)]
  const hoje = [tx('h1', '2026-12-20', 50)]

  it('informar o saldo hoje mostra exatamente o valor informado', () =>
  {
    const cash = ancorarSaldo(1000, [...antigos, ...hoje], ref)
    expect(cash.desde).toBe('2026-12-20')
    expect(computeSaldoDisponivel(cash, [...antigos, ...hoje], [], ref).disponivel).toBe(1000)
  })

  it('gasto novo desconta do saldo', () =>
  {
    const cash = ancorarSaldo(1000, [...antigos, ...hoje], ref)
    const depois = [...antigos, ...hoje, tx('h2', '2026-12-20', 80)]
    expect(computeSaldoDisponivel(cash, depois, [], ref).disponivel).toBe(920)
  })

  it('lançamento antigo saindo da lista baixada não mexe no saldo (o bug)', () =>
  {
    const cash = ancorarSaldo(1000, [...antigos, ...hoje], ref)
    const semAntigos = [...hoje, tx('h2', '2026-12-20', 80)]
    expect(computeSaldoDisponivel(cash, semAntigos, [], ref).disponivel).toBe(920)
  })

  it('sem âncora (registro antigo) segue somando a lista inteira', () =>
  {
    expect(computeSaldoDisponivel({ saldoInicial: 500 }, [...antigos, ...hoje], [], ref).disponivel).toBe(30)
  })

  it('parcela com data futura não entra no saldo de hoje', () =>
  {
    const cash = { saldoInicial: 1000, desde: '2026-12-01' }
    expect(computeSaldoDisponivel(cash, [tx('f', '2027-01-05', 200), tx('r', '2026-12-05', 100, 'receita')], [], ref).disponivel).toBe(1100)
  })
})
