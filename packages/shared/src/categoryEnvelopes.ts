/**
 * Envelopes mensais por categoria ("Restam R$ X em Lazer") e
 * provisões de despesas anuais previsíveis (IPVA, IPTU, revisão, anuidade).
 */
import { effectiveOwnExpense, FINANCE_CATEGORY_LABELS, type FinanceTx } from './finance'

export type AnnualProvision = {
  id: string
  titulo: string
  valorAnual: number
  mesVencimento: number
}

export type CategoryEnvelopeRow = {
  categoria: string
  label: string
  teto: number
  usado: number
  restante: number
  pct: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function monthlyProvisionTotal(items: AnnualProvision[]): number
{
  const total = items.reduce((acc, item) => acc + (Number(item.valorAnual) || 0) / 12, 0)
  return round2(total)
}

export function computeCategoryEnvelopes(
  txs: FinanceTx[],
  limits: Record<string, number>,
  ym: string,
  labels?: Record<string, string>,
): CategoryEnvelopeRow[]
{
  const spentByCat = new Map<string, number>()
  for (const tx of txs)
  {
    if (tx.tipo !== 'despesa' || tx.transferPairId) continue
    if (String(tx.data || '').slice(0, 7) !== ym) continue
    const own = effectiveOwnExpense(tx)
    if (own <= 0) continue
    spentByCat.set(tx.categoria, (spentByCat.get(tx.categoria) ?? 0) + own)
  }

  return Object.entries(limits)
    .filter(([, teto]) => Number.isFinite(teto) && teto > 0)
    .map(([categoria, teto]) =>
    {
      const usado = round2(spentByCat.get(categoria) ?? 0)
      const restante = round2(teto - usado)
      const pct = Math.min(100, Math.round((usado / teto) * 100))
      const label = labels?.[categoria] ?? FINANCE_CATEGORY_LABELS[categoria as keyof typeof FINANCE_CATEGORY_LABELS] ?? categoria
      return { categoria, label, teto: round2(teto), usado, restante, pct }
    })
    .sort((a, b) => b.pct - a.pct || a.restante - b.restante)
}
