import { formatBRL, monthIncomeTotal, type FinanceTx } from './finance'
import { cashExpenseTotal, creditExpenseTotal } from './financeCash'
import { addDaysIso, localTodayIso } from './dates'

export interface CashAccount
{
  saldoInicial: number
  /**
   * Dia (YYYY-MM-DD) a partir do qual saldoInicial vale: o saldo é ele mais os lançamentos
   * desse dia até hoje. Sem ele (registro antigo), contava a janela de lançamentos baixados,
   * que andava a cada gasto novo e mudava o saldo sozinho.
   */
  desde?: string
}

export type FinanceCardGradient =
  | 'purple'
  | 'obsidian'
  | 'sunset'
  | 'ocean'
  | 'mint'
  | 'copper'
  | 'wine'
  | 'green'
  | 'blue'
  | 'violet'
  | 'rose'

export interface FinanceCard
{
  id: string
  nome: string
  limite: number
  diaVencimento: number
  /** dia em que a fatura fecha; nele o disponível volta ao limite cheio se não houver parcelas */
  diaFechamento?: number
  /** valor extra por ciclo (chave AAAA-MM do início do ciclo); não muda o limite */
  adicionais?: Record<string, number>
  status: 'ativo' | 'bloqueado'
  bandeira: 'visa' | 'mastercard'
  tipoGradiente?: FinanceCardGradient
  numeroMascarado?: string
  titular?: string
  faturaAberta?: number
  /** Metadados de “cartão real” (edição local) */
  banco?: string
  enderecoCobranca?: string
  cep?: string
  validadeMesAno?: string
}

export interface ContaFixa
{
  id: number
  nome: string
  valor: number
  diaVencimento: number
  categoria: string
  ativa: boolean
}

export interface ContaAPagar
{
  id: number
  titulo: string
  valor: number
  vencimento: string
  status: 'aberta' | 'paga'
}

export interface FinanceGoal
{
  id: number
  titulo: string
  meta: number
  atual: number
}

export function demoCashAccount(): CashAccount
{
  return { saldoInicial: 1850 }
}

export function emptyCashAccount(): CashAccount
{
  return { saldoInicial: 0 }
}

export function emptyFinanceCards(): FinanceCard[]
{
  return []
}

export function demoFinanceCards(): FinanceCard[]
{
  return [
    {
      id: 'c1',
      nome: 'Cartão principal',
      limite: 8000,
      diaVencimento: 12,
      diaFechamento: 5,
      status: 'ativo',
      bandeira: 'mastercard',
      tipoGradiente: 'purple',
      numeroMascarado: '•••• 4821',
      titular: 'Titular',
      faturaAberta: 1240,
    },
    {
      id: 'c2',
      nome: 'Cartão da casa',
      limite: 3500,
      diaVencimento: 5,
      diaFechamento: 27,
      status: 'ativo',
      bandeira: 'visa',
      tipoGradiente: 'ocean',
      numeroMascarado: '•••• 9034',
      titular: 'Titular',
      faturaAberta: 680,
    },
  ]
}

/** Cartão plantado pelo modo demo — não entra em conta nova. */
export function isDemoFinanceCard(card: Pick<FinanceCard, 'id'>): boolean
{
  return card.id === 'c1' || card.id === 'c2'
}

export function demoContasFixas(): ContaFixa[]
{
  return [
    { id: 1, nome: 'Aluguel', valor: 1450, diaVencimento: 5, categoria: 'habitacao', ativa: true },
    { id: 2, nome: 'Internet', valor: 99.9, diaVencimento: 10, categoria: 'habitacao', ativa: true },
    { id: 3, nome: 'Academia', valor: 119, diaVencimento: 15, categoria: 'saude', ativa: true },
  ]
}

export function demoContasAPagar(): ContaAPagar[]
{
  const hoje = localTodayIso()
  return [
    { id: 1, titulo: 'Conta de luz', valor: 187.4, vencimento: addDaysIso(hoje, 1), status: 'aberta' },
    { id: 2, titulo: 'Fatura do cartão principal', valor: 1240, vencimento: addDaysIso(hoje, 5), status: 'aberta' },
    { id: 3, titulo: 'Condomínio', valor: 520, vencimento: addDaysIso(hoje, -3), status: 'paga' },
  ]
}

export function demoFinanceGoals(): FinanceGoal[]
{
  return [
    { id: 1, titulo: 'Reserva de emergência', meta: 10000, atual: 3200 },
    { id: 2, titulo: 'Viagem de férias', meta: 4000, atual: 1150 },
  ]
}

export function computeSaldoDisponivel(
  cash: CashAccount,
  txs: FinanceTx[],
  fixas: ContaFixa[],
  ref = new Date(),
): {
  disponivel: number
  receitas: number
  despesas: number
  fixasMes: number
  creditoAberto: number
}
{
  // lançamento com data futura (parcela de boleto, conta de amanhã) ainda não saiu da conta:
  // entra na projeção do fim do mês, não no saldo de hoje
  const today = localTodayIso(ref)
  const desde = cash.desde
  txs = txs.filter((t) =>
  {
    const d = String(t.data ?? '').slice(0, 10)
    if (d && d > today) return false
    // antes da âncora o valor já está dentro do saldo informado
    return !desde || !d || d >= desde
  })
  const receitas = monthIncomeTotal(txs)
  // Débito sai na hora; crédito só depois de pagar a fatura (lançamento “Fatura …”).
  const despesas = cashExpenseTotal(txs)
  const creditoAberto = creditExpenseTotal(txs)
  const fixasMes = fixas.filter((c) => c.ativa).reduce((acc, c) => acc + c.valor, 0)
  const disponivel = cash.saldoInicial + receitas - despesas
  return { disponivel, receitas, despesas, fixasMes, creditoAberto }
}

export function formatSaldo(value: number): string
{
  return formatBRL(value)
}

export type BankAccountType = 'corrente' | 'reserva' | 'beneficio_vr_va' | 'dinheiro'

export const BANK_ACCOUNT_TYPE_LABELS: Record<BankAccountType, string> = {
  corrente: 'Conta corrente',
  reserva: 'Reserva',
  beneficio_vr_va: 'Vale VR/VA',
  dinheiro: 'Dinheiro',
}

export interface BankAccount
{
  id: string
  nome: string
  tipo: BankAccountType
  saldoInicial: number
}

export type MultiAccountBalanceResult = {
  saldoLivreCaixa: number
  saldoReserva: number
  saldoBeneficios: number
  porConta: { account: BankAccount; saldo: number }[]
}

const roundMoney = (n: number) => Math.round(n * 100) / 100

/**
 * Calcula saldo separado por conta e isola benefícios (VR/VA) do caixa livre de boletos.
 * Transferências entre contas próprias atualizam o saldo de cada conta via `accountId`.
 */
export function computeMultiAccountBalances(
  accounts: BankAccount[],
  fallbackCash: CashAccount,
  txs: FinanceTx[],
  txAccountMap?: Record<string, string>,
  ref = new Date(),
): MultiAccountBalanceResult
{
  const list: BankAccount[] = accounts.length > 0
    ? accounts
    : [{ id: 'principal', nome: 'Conta principal', tipo: 'corrente', saldoInicial: fallbackCash.saldoInicial }]

  const primaryId = list.find((a) => a.tipo === 'corrente')?.id ?? list[0]!.id
  const knownIds = new Set(list.map((a) => a.id))
  const today = localTodayIso(ref)
  const deltaByAccount = new Map<string, number>()

  for (const tx of txs)
  {
    const txDate = String(tx.data || '').slice(0, 10)
    if (txDate && txDate > today) continue
    if (tx.tipo === 'despesa' && creditExpenseTotal([tx]) > 0) continue
    const rawAcc = tx.accountId ?? txAccountMap?.[tx.id]
    const accId = rawAcc && knownIds.has(rawAcc) ? rawAcc : primaryId
    const signed = tx.tipo === 'receita' ? Number(tx.valor) || 0 : -(Number(tx.valor) || 0)
    deltaByAccount.set(accId, (deltaByAccount.get(accId) ?? 0) + signed)
  }

  let saldoLivreCaixa = 0
  let saldoReserva = 0
  let saldoBeneficios = 0
  const porConta = list.map((account) =>
  {
    const saldo = roundMoney((Number(account.saldoInicial) || 0) + (deltaByAccount.get(account.id) ?? 0))
    if (account.tipo === 'beneficio_vr_va') saldoBeneficios = roundMoney(saldoBeneficios + saldo)
    else if (account.tipo === 'reserva') saldoReserva = roundMoney(saldoReserva + saldo)
    else saldoLivreCaixa = roundMoney(saldoLivreCaixa + saldo)
    return { account, saldo }
  })

  return { saldoLivreCaixa, saldoReserva, saldoBeneficios, porConta }
}


/**
 * Saldo informado pela pessoa vira âncora de hoje: o que já entrou ou saiu hoje
 * fica fora do saldoInicial, porque será somado pelos lançamentos do dia.
 */
export function ancorarSaldo(saldoAtual: number, txs: FinanceTx[], ref = new Date()): CashAccount
{
  const desde = localTodayIso(ref)
  const doDia = computeSaldoDisponivel({ saldoInicial: 0, desde }, txs, [], ref).disponivel
  return { saldoInicial: Math.round((saldoAtual - doDia) * 100) / 100, desde }
}
