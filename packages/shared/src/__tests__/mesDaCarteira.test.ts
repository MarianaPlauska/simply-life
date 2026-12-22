import { describe, expect, it } from 'vitest'
import { contasDoMes, totalAPagar, ymSomar } from '../mesDaCarteira'
import type { FinanceCard } from '../financeAccounts'

const card = { id: 'c1', nome: 'Principal', limite: 5000, diaVencimento: 10, diaFechamento: 3, status: 'ativo' } as FinanceCard

describe('contasDoMes', () =>
{
  const base = {
    fixas: [{ id: 1, nome: 'Aluguel', valor: 1450, diaVencimento: 5, categoria: 'habitacao', ativa: true }],
    bills: [
      { id: 7, titulo: 'Luz', valor: 187.4, vencimento: '2026-12-23', status: 'aberta' as const },
      { id: 8, titulo: 'IPVA', valor: 900, vencimento: '2027-01-20', status: 'aberta' as const },
    ],
    cards: [card],
    faturaDe: () => 1240,
    today: '2026-12-22',
  }

  it('lista o mês em ordem de vencimento, pagas no fim', () =>
  {
    const r = contasDoMes({ ...base, ym: '2026-12', isMonthPaid: (k) => k === 'fixa:1:2026-12' })
    expect(r.map((c) => c.titulo)).toEqual(['Luz', 'Aluguel'])
    expect(r[0].detalhe).toBe('Conta · Vence amanhã')
    expect(r[1].detalhe).toBe('Fixa · Paga')
    expect(totalAPagar(r)).toBe(187.4)
  })

  it('a fatura aberta cai no próximo vencimento, com o fechamento', () =>
  {
    const r = contasDoMes({ ...base, ym: '2027-01', isMonthPaid: () => false })
    expect(r.map((c) => c.titulo)).toEqual(['Aluguel', 'Fatura Principal', 'IPVA'])
    const fatura = r.find((c) => c.kind === 'cartao')!
    expect(fatura.dueIso).toBe('2027-01-10')
    expect(fatura.fechamentoIso).toBe('2027-01-03')
    expect(fatura.detalhe).toBe('Fecha dia 3 · Dia 10')
    expect(fatura.valor).toBe(1240)
  })

  it('soma meses', () =>
  {
    expect(ymSomar('2026-12', 1)).toBe('2027-01')
    expect(ymSomar('2027-01', -1)).toBe('2026-12')
  })
})
