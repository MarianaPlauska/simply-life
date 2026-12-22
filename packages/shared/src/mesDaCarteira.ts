import { addDaysIso, localTodayIso } from './dates'
import { dueDateInMonth, monthPaidKey, type DayDueBill } from './dayFocus'
import type { ContaAPagar, ContaFixa, FinanceCard } from './financeAccounts'

/**
 * Carteira, bloco Mês: as contas de um mês em ordem de vencimento
 * (fixas, contas a pagar e faturas), como Mobills e Organizze mostram.
 */

export type ContaDoMes = DayDueBill & {
  /** fatura: dia em que o cartão fecha neste mês */
  fechamentoIso?: string
}

export function ymSomar(ym: string, meses: number): string
{
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(y, m - 1 + meses, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function diasAte(de: string, ate: string): number
{
  const a = new Date(`${de}T12:00:00`).getTime()
  const b = new Date(`${ate}T12:00:00`).getTime()
  return Math.round((b - a) / 86400000)
}

function quando(dueIso: string, paid: boolean, today: string): string
{
  if (paid) return 'Paga'
  if (dueIso < today) return 'Atrasada'
  if (dueIso === today) return 'Vence hoje'
  if (dueIso === addDaysIso(today, 1)) return 'Vence amanhã'
  return `Dia ${Number(dueIso.slice(8, 10))}`
}

export function contasDoMes(input: {
  ym: string
  fixas: ContaFixa[]
  bills: ContaAPagar[]
  cards: FinanceCard[]
  isMonthPaid: (key: string) => boolean
  /** valor da fatura aberta do cartão (só entra no mês da fatura atual) */
  faturaDe: (card: FinanceCard) => number
  today?: string
}): ContaDoMes[]
{
  const today = input.today ?? localTodayIso()
  const base = `${input.ym}-01`
  const out: ContaDoMes[] = []
  const push = (c: Omit<ContaDoMes, 'daysLeft' | 'locked' | 'detalhe'>, origem: string) =>
  {
    const paid = Boolean(c.paid)
    out.push({
      ...c,
      daysLeft: diasAte(today, c.dueIso),
      locked: !paid && c.dueIso <= today,
      detalhe: `${origem} · ${quando(c.dueIso, paid, today)}`,
    })
  }

  for (const f of input.fixas)
  {
    if (!f.ativa) continue
    const dueIso = dueDateInMonth(base, f.diaVencimento)
    const key = monthPaidKey('fixa', f.id, dueIso)
    push({ key, kind: 'fixa', sourceId: f.id, titulo: f.nome, valor: f.valor, dueIso, paid: input.isMonthPaid(key) }, 'Fixa')
  }

  for (const b of input.bills)
  {
    const dueIso = b.vencimento.slice(0, 10)
    if (dueIso.slice(0, 7) !== input.ym) continue
    const key = `apagar:${b.id}`
    push({ key, kind: 'apagar', sourceId: b.id, titulo: b.titulo, valor: b.valor, dueIso, paid: b.status === 'paga' || input.isMonthPaid(key) }, 'Conta')
  }

  // fatura: a aberta vence no próximo vencimento a partir de hoje; meses seguintes ainda não têm valor
  const ymAtual = today.slice(0, 7)
  for (const card of input.cards)
  {
    if (card.status !== 'ativo') continue
    const vencAtual = dueDateInMonth(`${ymAtual}-01`, card.diaVencimento)
    const ymFatura = vencAtual < today ? ymSomar(ymAtual, 1) : ymAtual
    const dueIso = dueDateInMonth(base, card.diaVencimento)
    const key = monthPaidKey('cartao', card.id, dueIso)
    const paid = input.isMonthPaid(key)
    const valor = input.ym === ymFatura ? input.faturaDe(card) : 0
    if (!paid && !(valor > 0)) continue
    push({
      key,
      kind: 'cartao',
      sourceId: card.id,
      titulo: `Fatura ${card.nome}`,
      valor,
      dueIso,
      paid,
      fechamentoIso: card.diaFechamento ? dueDateInMonth(base, card.diaFechamento) : undefined,
    }, card.diaFechamento ? `Fecha dia ${card.diaFechamento}` : 'Cartão')
  }

  return out.sort((a, b) =>
  {
    if (Boolean(a.paid) !== Boolean(b.paid)) return a.paid ? 1 : -1
    return a.dueIso.localeCompare(b.dueIso) || a.titulo.localeCompare(b.titulo, 'pt-BR')
  })
}

/** Quanto ainda falta pagar no mês (só as abertas). */
export function totalAPagar(contas: ContaDoMes[]): number
{
  return Math.round(contas.filter((c) => !c.paid).reduce((a, c) => a + c.valor, 0) * 100) / 100
}
