import {
  cardFaturaAbertaDisplay,
  computeMultiAccountBalances,
  computeSaldoDisponivel,
  localTodayIso,
  medsCommittedMonthCost,
  monthEndProjection,
  monthlyProvisionTotal,
  nextMonthYm,
  projectNextMonthPay,
  type MonthProjection,
} from '@simply-life/shared'
import { useDataStore } from '../store/dataStore'
import { useDuePaidStore } from '../store/duePaidStore'
import { useSalaryStore } from '../store/salaryStore'
import { useBillAnswersStore } from '../store/billAnswersStore'
import { applyFinanceExtras, useFinanceExtrasStore } from '../store/financeExtrasStore'
import { mergeMedicamentosExtras, useHealthExtrasStore } from '../store/healthExtrasStore'

/** Competência anterior à de hoje: é ela que paga o salário deste mês. */
function prevCompetencia(ref = new Date()): string
{
  const y = ref.getMonth() === 0 ? ref.getFullYear() - 1 : ref.getFullYear()
  const m = ref.getMonth() === 0 ? 12 : ref.getMonth()
  return `${y}-${String(m).padStart(2, '0')}`
}

/** Soma mensal de provisões anuais e reposição de medicamentos contínuos prevista para o resto do mês. */
export function committedExtrasMonthlyCost(ref = new Date()): number
{
  const finExtras = useFinanceExtrasStore.getState()
  const healthExtras = useHealthExtrasStore.getState()
  const meds = mergeMedicamentosExtras(useDataStore.getState().medicamentos, healthExtras.medMeta)
  const lastDay = new Date(ref.getFullYear(), ref.getMonth() + 1, 0).getDate()
  const daysLeft = Math.max(1, lastDay - ref.getDate() + 1)
  const provisions = monthlyProvisionTotal(finExtras.annualProvisions)
  const medsCost = medsCommittedMonthCost(meds, daysLeft)
  return Math.round((provisions + medsCost) * 100) / 100
}

/** Projeção do fim do mês com o que está nos stores agora (Carteira, Coach e checagem de compra). */
export function currentMonthProjection(): MonthProjection
{
  const { finance: rawTxs, contasFixas: fixas, financeCards: cards, cashAccount: cash } = useDataStore.getState()
  const finExtras = useFinanceExtrasStore.getState()
  const txsAll = applyFinanceExtras(rawTxs, finExtras)
  const benefitIds = new Set(finExtras.accounts.filter((a) => a.tipo === 'beneficio_vr_va').map((a) => a.id))
  const txs = txsAll.filter((t) => !t.transferPairId && (!t.accountId || !benefitIds.has(t.accountId)))

  const paidKeys = useDuePaidStore.getState().keys
  const { salary, confirmations, forecast } = useSalaryStore.getState()
  const emAberto = useBillAnswersStore.getState().emAberto

  const saldo = finExtras.accounts.length > 0
    ? computeMultiAccountBalances(finExtras.accounts, cash, txsAll, finExtras.txAccountMap).saldoLivreCaixa
    : computeSaldoDisponivel(cash, txs, fixas).disponivel

  const faturas = cards.map((c) => ({
    cardId: c.id,
    nome: c.nome,
    valor: cardFaturaAbertaDisplay(c, txs),
    diaVencimento: c.diaVencimento,
  }))
  // salário que ainda cai neste mês e não foi confirmado
  const receitas: { label: string; valor: number; data: string }[] = []
  if (salary)
  {
    const prevComp = prevCompetencia()
    const f = forecast(prevComp)
    if (f && !confirmations.some((c) => c.competencia === prevComp && c.confirmadoEm))
    {
      receitas.push({ label: `${salary.titulo} (previsto)`, valor: f.liquido ?? f.bruto, data: f.pagamento })
    }
  }
  const ym = localTodayIso().slice(0, 7)
  return monthEndProjection({ saldoDisponivel: saldo, txs, fixas, paidKeys, faturas, receitas, vencidasEmAberto: emAberto[ym] ?? [] })
}

/**
 * Quanto entra por mês, para avaliar parcelas nos meses seguintes.
 * Salário cadastrado (líquido previsto, ou bruto) ou, sem ele, a média das receitas dos últimos 3 meses.
 */
/** Hora extra do próximo mês, calculada das horas que a pessoa informou. */
export function plannedIncomeExtra(ym: string): number
{
  const { salary } = useSalaryStore.getState()
  if (!salary || !(salary.base > 0)) return 0
  const next = nextMonthYm(localTodayIso())
  if (ym !== next) return 0
  const hours = (salary.hePlanejadaMin ?? 0) / 60
  if (hours <= 0) return 0
  return projectNextMonthPay(salary, hours, ym).horaExtra
}

export function expectedMonthlyIncome(): number | null
{
  const { salary, forecast } = useSalaryStore.getState()
  if (salary && salary.base > 0)
  {
    const f = forecast(prevCompetencia())
    if (f) return f.liquido ?? f.bruto
  }
  const thisYm = localTodayIso().slice(0, 7)
  const byYm = new Map<string, number>()
  const txs = applyFinanceExtras(useDataStore.getState().finance, useFinanceExtrasStore.getState())
  for (const t of txs)
  {
    if (t.tipo !== 'receita' || t.transferPairId) continue
    const ym = String(t.data).slice(0, 7)
    if (ym >= thisYm) continue
    byYm.set(ym, (byYm.get(ym) ?? 0) + t.valor)
  }
  const last = [...byYm.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 3)
  if (!last.length) return null
  return Math.round((last.reduce((a, [, v]) => a + v, 0) / last.length) * 100) / 100
}

/** Lê do aparelho o que a projeção usa (salário, contas pagas, respostas "ainda não", extras). */
export async function hydrateProjectionStores(): Promise<void>
{
  useDuePaidStore.getState().hydrate()
  await Promise.all([
    useSalaryStore.getState().hydrate(),
    useBillAnswersStore.getState().hydrate(),
    useFinanceExtrasStore.getState().hydrate(),
    useHealthExtrasStore.getState().hydrate(),
  ])
}

