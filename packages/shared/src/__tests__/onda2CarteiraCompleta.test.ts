import { describe, expect, it } from 'vitest'
import { computeCategoryEnvelopes, monthlyProvisionTotal } from '../categoryEnvelopes'
import { effectiveOwnExpense, monthExpenseTotal, monthIncomeTotal, rankCategoriesBySpend, summarizePendingSplits, type FinanceTx } from '../finance'
import { computeMultiAccountBalances, type BankAccount } from '../financeAccounts'
import { learnMerchantCategories, predictCategoryForTitle } from '../merchantMemory'
import { parseAnyBankImport, parseOfxTransactions } from '../ofxParse'
import { parseBankTextSnippet } from '../pixReceiptParse'
import { checkPurchase } from '../purchaseCheck'
import { monthEndProjection } from '../financeProjection'

describe('Onda 2 - OFX, Pix e memória de categoria', () =>
{
  it('lê extrato OFX SGML padrão dos bancos brasileiros', () =>
  {
    const ofx = `
OFXHEADER:100
<OFX>
<BANKMSGSRSV1>
<STMTTRNRS>
<STMTRS>
<BANKTRANLIST>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261214120000[-3:BRT]
<TRNAMT>-48.90
<FITID>101
<MEMO>PADARIA PAO QUENTE
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261215100000[-3:BRT]
<TRNAMT>1200.00
<FITID>102
<MEMO>PIX RECEBIDO CLIENTE
</STMTTRN>
</BANKTRANLIST>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>`
    const rows = parseOfxTransactions(ofx)
    expect(rows).toEqual([
      { descricao: 'PADARIA PAO QUENTE', valor: 48.9, tipo: 'despesa', data: '2026-12-14' },
      { descricao: 'PIX RECEBIDO CLIENTE', valor: 1200, tipo: 'receita', data: '2026-12-15' },
    ])
    expect(parseAnyBankImport(ofx).format).toBe('ofx')
  })

  it('lê comprovante Pix ou notificação bancária de texto', () =>
  {
    const sent = parseBankTextSnippet('Você enviou um Pix de R$ 64,50 para Farmacia Sao Paulo em 16/12/2026', '2026-12-16')
    expect(sent).toEqual({ descricao: 'Farmacia Sao Paulo', valor: 64.5, tipo: 'despesa', data: '2026-12-16' })

    const rec = parseBankTextSnippet('Pix recebido de R$ 200,00 de Carlos Silva', '2026-12-16')
    expect(rec).toEqual({ descricao: 'Carlos Silva', valor: 200, tipo: 'receita', data: '2026-12-16' })
    expect(parseAnyBankImport('Compra aprovada no valor de R$ 35,00 em Padaria Central').format).toBe('pix')
  })

  it('aprende categoria por estabelecimento sem IA', () =>
  {
    const mem = learnMerchantCategories([
      { titulo: 'Padaria Pão Quente', categoria: 'alimentacao' },
      { titulo: 'Droga Raia', categoria: 'saude' },
    ])
    expect(predictCategoryForTitle('PIX PADARIA PAO QUENTE', mem)).toBe('alimentacao')
    expect(predictCategoryForTitle('Uber viagem', mem)).toBe('transporte')
  })
})

describe('Onda 2 - Múltiplas contas/VR, transferências, divisão, envelopes e provisões', () =>
{
  const accounts: BankAccount[] = [
    { id: 'cc', nome: 'Banco Principal', tipo: 'corrente', saldoInicial: 1000 },
    { id: 'vr', nome: 'Alelo VR', tipo: 'beneficio_vr_va', saldoInicial: 600 },
    { id: 'res', nome: 'Caixinha', tipo: 'reserva', saldoInicial: 2000 },
  ]

  const txs: FinanceTx[] = [
    { id: '1', titulo: 'Almoço VR', valor: 50, categoria: 'alimentacao', data: '2026-12-10', tipo: 'despesa', accountId: 'vr' },
    { id: '2', titulo: 'Jantar dividido', valor: 140, categoria: 'lazer', data: '2026-12-11', tipo: 'despesa', accountId: 'cc', divisao: { pessoa: 'Ana', valorOutro: 70, quitado: false } },
    { id: '3', titulo: 'Transferência reserva', valor: 200, categoria: 'outros', data: '2026-12-12', tipo: 'despesa', accountId: 'cc', transferPairId: 'tr1' },
    { id: '4', titulo: 'Transferência reserva', valor: 200, categoria: 'outros', data: '2026-12-12', tipo: 'receita', accountId: 'res', transferPairId: 'tr1' },
  ]

  it('isola saldo VR/VA do saldo livre e ignora transferência como gasto', () =>
  {
    const bal = computeMultiAccountBalances(accounts, { saldoInicial: 0 }, txs, undefined, new Date(2026, 11, 16))
    expect(bal.saldoBeneficios).toBe(550)
    expect(bal.saldoLivreCaixa).toBe(660)
    expect(bal.saldoReserva).toBe(2200)

    expect(monthExpenseTotal(txs)).toBe(120) // 50 + (140 - 70), ignora transferência de 200
    expect(monthIncomeTotal(txs)).toBe(0) // ignora transferência de 200
  })

  it('resume acertos pendentes de divisão e desconta da categoria', () =>
  {
    expect(effectiveOwnExpense(txs[1]!)).toBe(70)
    expect(rankCategoriesBySpend(txs).find((c) => c.categoria === 'lazer')?.total).toBe(70)
    expect(summarizePendingSplits(txs)).toEqual([{ pessoa: 'Ana', total: 70, count: 1, txIds: ['2'] }])
  })

  it('calcula tetos por categoria e desconta provisão anual em checkPurchase', () =>
  {
    const env = computeCategoryEnvelopes(txs, { lazer: 200, alimentacao: 400 }, '2026-12')
    expect(env.find((e) => e.categoria === 'lazer')).toMatchObject({ usado: 70, restante: 130, pct: 35 })

    const prov = monthlyProvisionTotal([{ id: 'ipva', titulo: 'IPVA', valorAnual: 1200, mesVencimento: 1 }])
    expect(prov).toBe(100)

    const proj = monthEndProjection({
      ref: new Date(2026, 11, 16),
      saldoDisponivel: 1000,
      txs: [],
      fixas: [],
      paidKeys: new Set(),
      faturas: [],
      receitas: [],
    })
    const check = checkPurchase({
      ref: new Date(2026, 11, 16),
      projection: proj,
      launches: [{ valor: 500, data: '2026-12-16' }],
      txs: [],
      fixas: [],
      rendaMensal: 3000,
      compromissosExtrasMensais: prov,
    })
    expect(check.pior?.sobraAntes).toBe(900)
    expect(check.pior?.sobraDepois).toBe(400)
  })
})
