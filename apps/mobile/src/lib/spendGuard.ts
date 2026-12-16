import {
  checkPurchase,
  formatBRL,
  localTodayIso,
  purchaseCheckMessage,
  type PurchaseCheck,
  type PurchaseLaunch,
} from '@simply-life/shared'
import { useDataStore } from '../store/dataStore'
import { useSpendGuardStore, type SpendGuardHostId } from '../store/spendGuardStore'
import { committedExtrasMonthlyCost, currentMonthProjection, expectedMonthlyIncome, hydrateProjectionStores, plannedIncomeExtra } from './monthProjection'

let hydrated: Promise<void> | null = null

export type SpendGuardInput = {
  /** cada lançamento que o gasto vai criar (uma linha por parcela) */
  launches: PurchaseLaunch[]
  /** cartão de crédito usado, se for no crédito */
  cardId?: string | null
  host?: SpendGuardHostId
}

/** Refaz a conta do mês (e dos próximos, se houver parcelas) com o gasto novo. */
export function evaluateSpend(input: Omit<SpendGuardInput, 'host'>): PurchaseCheck
{
  const { finance: txs, contasFixas: fixas, financeCards } = useDataStore.getState()
  const card = input.cardId ? financeCards.find((c) => c.id === input.cardId) : null
  const extraPorMes: Record<string, number> = {}
  const thisYm = localTodayIso().slice(0, 7)
  const [y, m] = thisYm.split('-').map(Number)
  const nextDate = new Date(y, m, 1)
  const nextYm = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}`
  for (const ym of [thisYm, nextYm])
  {
    const extra = plannedIncomeExtra(ym)
    if (extra > 0) extraPorMes[ym] = extra
  }
  return checkPurchase({
    projection: currentMonthProjection(),
    launches: input.launches,
    credito: card ? { diaVencimento: card.diaVencimento } : null,
    txs,
    fixas,
    rendaMensal: expectedMonthlyIncome(),
    extraPorMes,
    compromissosExtrasMensais: committedExtrasMonthlyCost(),
  })
}

/**
 * Chamar antes de salvar um gasto, em qualquer tela.
 * Se o gasto aperta o mês, abre o aviso e espera: true = pode salvar, false = a pessoa desistiu.
 * Se o gasto deixa o mês negativo, não salva. Nos outros casos, avisa.
 */
export async function guardSpend(input: SpendGuardInput): Promise<boolean>
{
  const guard = useSpendGuardStore.getState()
  await guard.hydrate()
  if (useSpendGuardStore.getState().level === 'desligado') return true
  try
  {
    hydrated ??= hydrateProjectionStores()
    await hydrated
    const check = evaluateSpend(input)
    if (check.tom === 'tranquilo' || check.tom === 'sem-dados') return true
    const msg = purchaseCheckMessage(check, formatBRL)
    const bloquear = check.tom === 'apertado'
    return await useSpendGuardStore.getState().ask({
      host: input.host ?? 'root',
      titulo: msg.titulo,
      mensagem: msg.mensagem,
      check,
      firme: !bloquear && useSpendGuardStore.getState().level === 'firme',
      bloquear,
    })
  }
  catch
  {
    // a conta nunca trava o lançamento
    return true
  }
}
