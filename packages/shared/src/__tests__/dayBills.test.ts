import { describe, expect, it } from 'vitest'
import { billsDueOnIso, billsOnIso, findBillPaymentTxId, monthPaidKey } from '../dayFocus'
import type { FinanceTx } from '../finance'
import type { ContaAPagar, ContaFixa, FinanceCard } from '../financeAccounts'

const TODAY = '2026-12-15'

describe('contas na lista do dia: marcar e desmarcar como paga', () =>
{
  it('alterna conta a pagar ("Streaming - Vitoria · R$ 8,11 · 15 dez") entre aberta e paga', () =>
  {
    const contaAberta: ContaAPagar = {
      id: 42,
      titulo: 'Streaming - Vitoria',
      valor: 8.11,
      vencimento: '2026-12-15',
      status: 'aberta',
    }
    const paidKeys = new Set<string>()
    const isPaid = (k: string) => paidKeys.has(k)

    const antes = billsOnIso(TODAY, [], [contaAberta], [], isPaid, TODAY, { includePaid: true })
    expect(antes).toHaveLength(1)
    expect(antes[0].titulo).toBe('Streaming - Vitoria')
    expect(antes[0].valor).toBe(8.11)
    expect(antes[0].paid).toBe(false)
    expect(billsDueOnIso(TODAY, [], [contaAberta], [], isPaid, TODAY)).toHaveLength(1)

    // Marca como paga: permanece visível no dia (paid: true) para feedback e desfazer
    const contaPaga: ContaAPagar = { ...contaAberta, status: 'paga' }
    paidKeys.add(antes[0].key)
    const depois = billsOnIso(TODAY, [], [contaPaga], [], isPaid, TODAY, { includePaid: true })
    expect(depois).toHaveLength(1)
    expect(depois[0].paid).toBe(true)
    expect(depois[0].detalhe).toContain('Paga')
    expect(billsDueOnIso(TODAY, [], [contaPaga], [], isPaid, TODAY)).toHaveLength(0)

    // Desmarca como paga (desfazer): volta para aberta
    paidKeys.delete(antes[0].key)
    const desfeita = billsOnIso(TODAY, [], [contaAberta], [], isPaid, TODAY, { includePaid: true })
    expect(desfeita).toHaveLength(1)
    expect(desfeita[0].paid).toBe(false)
  })

  it('mantém contas abertas antes das pagas no dia e suporta fixa + cartão', () =>
  {
    const fixa: ContaFixa = {
      id: 7,
      nome: 'Internet',
      valor: 119.9,
      diaVencimento: 15,
      categoria: 'habitacao',
      ativa: true,
    }
    const apagar: ContaAPagar = {
      id: 9,
      titulo: 'Streaming - Vitoria',
      valor: 8.11,
      vencimento: '2026-12-15',
      status: 'aberta',
    }
    const card: FinanceCard = {
      id: 'c1',
      nome: 'Nubank',
      limite: 3000,
      faturaAberta: 0,
      diaVencimento: 15,
      status: 'ativo',
    }

    const paidKeys = new Set<string>([
      monthPaidKey('fixa', fixa.id, '2026-12-15'),
      monthPaidKey('cartao', card.id, '2026-12-15'),
    ])
    const lista = billsOnIso(TODAY, [fixa], [apagar], [card], (k) => paidKeys.has(k), TODAY, { includePaid: true })

    expect(lista.map((c) => ({ titulo: c.titulo, paid: c.paid }))).toEqual([
      { titulo: 'Streaming - Vitoria', paid: false },
      { titulo: 'Internet', paid: true },
      { titulo: 'Fatura Nubank', paid: true },
    ])
  })

  it('localiza o lançamento financeiro correspondente para estornar ao desmarcar', () =>
  {
    const txs: FinanceTx[] = [
      {
        id: 'tx-streaming',
        titulo: 'Streaming - Vitoria',
        valor: 8.11,
        categoria: 'outros',
        data: '2026-12-15',
        tipo: 'despesa',
        formaPagamento: 'debito',
      },
      {
        id: 'tx-fixa',
        titulo: 'Internet',
        valor: 119.9,
        categoria: 'habitacao',
        data: '2026-12-15',
        tipo: 'despesa',
        formaPagamento: 'debito',
        fixaId: '7',
      },
      {
        id: 'tx-cartao',
        titulo: 'Fatura Nubank',
        valor: 450,
        categoria: 'outros',
        data: '2026-12-15',
        tipo: 'despesa',
        formaPagamento: 'debito',
      },
    ]

    expect(
      findBillPaymentTxId(txs, {
        kind: 'apagar',
        sourceId: 42,
        titulo: 'Streaming - Vitoria',
        valor: 8.11,
        dueIso: '2026-12-15',
      }),
    ).toBe('tx-streaming')

    expect(
      findBillPaymentTxId(txs, {
        kind: 'fixa',
        sourceId: 7,
        titulo: 'Internet',
        valor: 119.9,
        dueIso: '2026-12-15',
      }),
    ).toBe('tx-fixa')

    expect(
      findBillPaymentTxId(txs, {
        kind: 'cartao',
        sourceId: 'c1',
        titulo: 'Fatura Nubank',
        valor: 450,
        dueIso: '2026-12-15',
      }),
    ).toBe('tx-cartao')
  })
})
