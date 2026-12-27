import { create } from 'zustand'
import {
  demoFinance,
  demoHumor,
  demoTasks,
  demoHabits,
  starterHabits,
  demoMedicamentos,
  demoCashAccount,
  emptyCashAccount,
  demoFinanceCards,
  emptyFinanceCards,
  isDemoFinanceCard,
  demoContasFixas,
  demoContasAPagar,
  demoFinanceGoals,
  pickMoodCareMessage,
  dueDateForBucket,
  type DueBucket,
  type FinanceCategory,
  type FinanceGoal,
  type FinanceTx,
  type HumorRegistro,
  type ImportedTransactionRow,
  type MobileTask,
  type TaskStatus,
  type HabitoDiario,
  type Medicamento,
  type CashAccount,
  type FinanceCard,
  type ContaFixa,
  type FinancePaymentMethod,
  type ContaAPagar,
  findHabit,
  ensureSonoHabit,
  computeSaldoDisponivel,
  ancorarSaldo,
  aguaMlPorCopo,
  currentWeekIsos,
  isDemoHumorRow,
  localTodayIso,
  parseBlocoFala,
  stampEvoPct,
  invoicePaidKey,
  classifyDump,
  findBillPaymentTxId,
  marcasDeAviso,
  sugerirAvisos,
  metaDaTarefa,
  nextElasticDueIso,
  type DayDueBill,
  type DumpItem,
  type DumpKind,
  type FinanceTxSplit,
} from '@simply-life/shared'
import { useFinanceExtrasStore } from './financeExtrasStore'
import { fetchHumorMes, limparNotaHumor, registrarHumor } from '../lib/sync/humor'
import { createTarefa, fetchTarefas, insertSubtarefa, deleteSubtarefa, archiveTarefa, patchTarefa, persistTaskStatus, pushTarefaState, toggleSubtarefa, updateTarefaDue } from '../lib/sync/tasks'
import { dropPending, enqueue, isPending, registerSyncExecutor, renamePending, syncOrQueue } from '../lib/offlineQueue'
import {
  addDespesa,
  deleteDespesa,
  deleteDespesas,
  DuplicateImportError,
  fetchDespesasComSaldo,
  parseExpenseQuick,
  updateDespesa,
  type DespesaPatch,
} from '../lib/sync/finance'
import { monthPaidKey, planImport } from '@simply-life/shared'
import {
  bumpHabitoProgress,
  ensureAguaHabit,
  fetchHabitos,
  patchHabitoAgua,
  patchHabitoConfig,
  syncAguaProgress,
} from '../lib/sync/habits'
import {
  aguaRegistrosHoje,
  configAposResetDiario,
  habitoPrecisaReset,
  isLocalHabitId,
  mergeHabitosAfterFetch,
} from '../lib/sync/habitDayBoundary'
import { fetchHabitHistoricoRows, upsertHabitHistoricoCups } from '../lib/sync/habitHistorico'
import { saveHabitDay } from '../lib/habitDailyTotals'
import { useTaskHabitsStore } from './taskHabitsStore'
import {
  deleteMedicamento,
  fetchMedicamentos,
  insertMedicamento,
  toggleMedicamentoTomado,
} from '../lib/sync/medicamentos'
import {
  fetchCashAccount,
  fetchContasAPagar,
  fetchContasFixas,
  fetchFinanceCards,
  insertContaFixa,
  insertContaAPagar,
  updateContaAPagarStatus,
  updateContaFixa,
  deleteContaFixa,
  deleteContaAPagar,
  insertFinanceCard,
  updateFinanceCardRow,
  deleteFinanceCard,
  fetchFinanceGoals,
  insertFinanceGoal,
  updateFinanceGoalRow,
  deleteFinanceGoal,
  upsertCashAccount,
} from '../lib/sync/financeAccounts'
import { useAuthStore } from './authStore'
import { usePrefsStore } from './prefsStore'
import { loadOfflineBundle, saveOfflineBundle } from '../lib/offlineCache'
import { supabaseConfigured } from '../lib/supabase'
import { hapticLight } from '../lib/haptics'
import { rewardTaskDone } from '../lib/taskReward'
import { fillAdventureEnergy } from '../lib/adventureEnergy'
import { useGamificationStore } from './gamificationStore'
import { useWaterLogStore } from './waterLogStore'
import { useBodyWeekStore } from './bodyWeekStore'
import { useActivityStore } from './activityStore'
import { useDuePaidStore } from './duePaidStore'
import { cancelTaskReminder, ensureAvisoPermission } from '../lib/pushNotifications'
import { lerPreferenciasAviso } from '../lib/avisoPreferencias'
import { friendlyError } from '../lib/friendlyError'
import { newBlocoId, useMeuMundoStore } from './meuMundoStore'

export type DumpCounts = Record<DumpKind, number>

export function emptyDumpCounts(): DumpCounts
{
  return { tarefa: 0, lembrete: 0, gasto: 0, receita: 0, conta: 0 }
}

/** Marca de lembrete na anotação da tarefa (mesmo padrão de #lista: e #verdepois). */
export const DUMP_REMINDER_TAG = '#lembrete'

/** id local único (várias criações no mesmo milissegundo não colidem) */
let localSeq = 0
function localId(): string
{
  localSeq = (localSeq + 1) % 1e6
  return `local-${Date.now()}-${localSeq}`
}

/** Sem conta (convidado) ou sem Supabase: fica só no aparelho. */
function remoteEnabled(): boolean
{
  return !useLocal(useAuthStore.getState().isGuest)
}

function useLocal(isGuest?: boolean): boolean
{
  return Boolean(isGuest) || !supabaseConfigured
}

type DataState = {
  loading: boolean
  error: string | null
  source: 'remote' | 'demo' | 'idle'
  /** Convidado que montou os próprios dados nas boas-vindas (sem dados de exemplo). */
  guestOwnData: boolean
  humor: HumorRegistro[]
  tasks: MobileTask[]
  finance: FinanceTx[]
  habits: HabitoDiario[]
  /** Copos por dia (historico_habitos) para gráfico semanal de água. */
  waterWeekDays: Record<string, number>
  medicamentos: Medicamento[]
  cashAccount: CashAccount
  financeCards: FinanceCard[]
  contasFixas: ContaFixa[]
  contasAPagar: ContaAPagar[]
  financeGoals: FinanceGoal[]
  lastAxelCare: string | null
  refreshAll: (opts: { isGuest: boolean }) => Promise<void>
  reset: () => void
  addHumor: (humor: number, nota?: string, isGuest?: boolean) => Promise<void>
  clearHumorNote: (id: number, isGuest?: boolean) => Promise<void>
  addTask: (
    titulo: string,
    isGuest?: boolean,
    notas?: string,
    extra?: {
      dataVencimento?: string | null
      horaMinutos?: number | null
      estimativaMinutos?: number
      prioridade?: 1 | 2 | 3
      status?: TaskStatus
      checklist?: string[]
    },
  ) => Promise<void>
  addExpenseFromText: (
    text: string,
    isGuest?: boolean,
    opts?: {
      categoria?: FinanceCategory
      data?: string
      tipo?: 'despesa' | 'receita'
      formaPagamento?: FinancePaymentMethod
      cardId?: string
      folderId?: string
      escopo?: import('@simply-life/shared').FinanceEscopo
      pagoContaCasal?: boolean
      partnerWorkspaceId?: string | null
      /** parcelas da mesma compra */
      grupoParcela?: string
      /** já lido (Dump): usa título e valor prontos, sem reler o texto */
      lido?: { titulo: string; valor: number }
      accountId?: string
      transferPairId?: string
      divisao?: FinanceTxSplit
    },
  ) => Promise<{ ok: boolean; error?: string; txId?: string }>
  /** Dump sem revisão: classifica e salva direto (compatibilidade). */
  commitDump: (text: string, isGuest?: boolean) => Promise<{ ok: boolean; error?: string; count?: number; counts?: DumpCounts }>
  /** Dump revisado: salva cada item com a ação do seu tipo. */
  commitDumpItems: (items: DumpItem[], isGuest?: boolean) => Promise<{ ok: boolean; error?: string; count: number; counts: DumpCounts }>
  /** Nova conta "a pagar" (aparece no Kanban e no Foco do dia) */
  addContaAPagar: (
    input: { titulo: string; valor: number; vencimento: string; categoria?: FinanceCategory | null },
    isGuest?: boolean,
  ) => Promise<{ ok: boolean; error?: string; id?: number }>
  toggleTaskCheck: (taskId: string, subId: string, feito: boolean, isGuest?: boolean) => Promise<void>
  toggleTaskDone: (taskId: string, isGuest?: boolean) => Promise<void>
  setTaskStatus: (taskId: string, status: TaskStatus, isGuest?: boolean) => Promise<void>
  addWaterCup: (isGuest?: boolean) => Promise<void>
  removeWaterCup: (isGuest?: boolean) => Promise<void>
  /** Define os copos do dia de uma vez (toque no 3º copo marca 3). */
  setWaterCups: (copos: number, isGuest?: boolean) => Promise<void>
  /** metaMl: meta escolhida em ml (fica em config.meta_ml, separada do tamanho do copo) */
  patchAguaHabit: (patch: { metaDiaria?: number; mlPorCopo?: number; metaMl?: number; exibir?: 'copos' | 'litros' }, isGuest?: boolean) => Promise<void>
  patchTreinoConfig: (config: Record<string, unknown>, isGuest?: boolean) => Promise<void>
  addProteinGrams: (grams: number, isGuest?: boolean) => Promise<void>
  setSleepHours: (hours: number, isGuest?: boolean) => Promise<void>
  toggleTreinoDone: (isGuest?: boolean) => Promise<void>
  toggleMedicamento: (id: number, isGuest?: boolean) => Promise<void>
  addMedicamento: (nome: string, horario: string, isGuest?: boolean) => Promise<{ error?: string; id?: number }>
  removeMedicamento: (id: number, isGuest?: boolean) => Promise<void>
  moveTaskBucket: (taskId: string, bucket: DueBucket, isGuest?: boolean) => Promise<void>
  /**
   * dedupe (padrão true, extrato CSV): pula o que já existe. Lançamento manual passa false.
   * Volta quantos entraram, quantos já existiam e quantos falharam.
   */
  importFinanceRows: (
    rows: ImportedTransactionRow[],
    isGuest?: boolean,
    opts?: { dedupe?: boolean },
  ) => Promise<{ imported: number; duplicates: number; failed: number }>
  /** editar um lançamento (antes só dava para inserir) */
  updateFinanceTx: (id: string, patch: DespesaPatch, isGuest?: boolean) => Promise<{ ok: boolean; error?: string }>
  removeFinanceTx: (id: string, isGuest?: boolean) => Promise<{ ok: boolean; error?: string }>
  /** apaga vários (parcelas de uma compra) */
  removeFinanceTxs: (ids: string[], isGuest?: boolean) => Promise<{ ok: boolean; error?: string }>
  /** apaga os lançamentos do mês atual e zera o saldo inicial */
  resetCurrentMonth: (isGuest?: boolean) => Promise<{ ok: boolean; removed: number; error?: string }>
  addFinanceGoal: (titulo: string, meta: number) => void
  /** guardar dinheiro numa meta (valor negativo = retirar) */
  contributeFinanceGoal: (id: number, valor: number) => Promise<{ ok: boolean; error?: string }>
  updateFinanceGoal: (id: number, patch: Partial<Pick<FinanceGoal, 'titulo' | 'meta' | 'atual'>>) => Promise<{ ok: boolean; error?: string }>
  removeFinanceGoal: (id: number) => Promise<{ ok: boolean; error?: string }>
  /**
   * "Já paguei" numa conta fixa: lança o gasto ligado à fixa (entra no saldo e nos
   * relatórios) e marca o mês como pago. Antes, marcar no Kanban só escondia a conta.
   */
  settleFixa: (fixaId: number, isGuest?: boolean, paidKeyOverride?: string) => Promise<{ ok: boolean; error?: string }>
  /** conta do dia no Kanban (fixa, fatura ou "a pagar") → a ação certa para cada tipo */
  settleBill: (bill: { kind: string; key: string; sourceId: string | number; titulo?: string; valor?: number; dueIso?: string }, isGuest?: boolean) => Promise<void>
  /** marca ou desmarca uma conta do dia como paga, refletindo no saldo e extrato */
  toggleBillPaid: (bill: DayDueBill, isGuest?: boolean) => Promise<{ ok: boolean; paid: boolean; error?: string }>
  addCardSpend: (
    cardId: string,
    valor: number,
    titulo: string,
    isGuest?: boolean,
    opts?: { data?: string; categoria?: FinanceCategory; somarFatura?: boolean; folderId?: string; grupoParcela?: string },
  ) => Promise<{ ok: boolean; error?: string }>
  payCardInvoice: (
    cardId: string,
    isGuest?: boolean,
    /** valor e dia que a pessoa disse ("paguei o nubank dia 10, 1200,50"); sem eles, a fatura aberta deste mês */
    opts?: { valor?: number; data?: string },
  ) => Promise<{ ok: boolean; error?: string }>
  addContaFixa: (input: {
    nome: string
    valor: number
    categoria?: string
    diaVencimento?: number
    isGuest?: boolean
  }) => Promise<{ ok: boolean; error?: string; id?: number }>
  patchContaFixa: (
    id: number,
    patch: Partial<Pick<ContaFixa, 'nome' | 'valor' | 'diaVencimento' | 'categoria' | 'ativa'>>,
    isGuest?: boolean,
  ) => Promise<{ ok: boolean; error?: string }>
  markContaAPagar: (id: number, paga: boolean, isGuest?: boolean) => Promise<void>
  removeContaFixa: (id: number, isGuest?: boolean) => Promise<{ ok: boolean; error?: string }>
  removeContaAPagar: (id: number, isGuest?: boolean) => Promise<{ ok: boolean; error?: string }>
  patchTaskNotes: (taskId: string, notes: string) => void
  patchTask: (taskId: string, patch: Partial<MobileTask>, isGuest?: boolean) => Promise<void>
  removeTask: (taskId: string, isGuest?: boolean) => Promise<void>
  addChecklistItem: (taskId: string, texto: string, isGuest?: boolean) => Promise<void>
  removeChecklistItem: (taskId: string, subId: string, isGuest?: boolean) => Promise<void>
  /** Bloqueia/desbloqueia cartão (estado local + demo) */
  setFinanceCardStatus: (cardId: string, status: FinanceCard['status']) => void
  /** Atualiza perfil do cartão (local/demo) */
  updateFinanceCard: (cardId: string, patch: Partial<FinanceCard>) => void
  addFinanceCard: (input: {
    nome: string
    limite: number
    diaVencimento: number
    bandeira?: FinanceCard['bandeira']
    tipoGradiente?: FinanceCard['tipoGradiente']
    titular?: string
    numeroMascarado?: string
  }) => FinanceCard
  removeFinanceCard: (cardId: string) => void
  /** Meta de sono (h) ou proteína (g). Fica também nas preferências, que sincronizam. */
  setHabitGoal: (tipo: 'sono' | 'proteina', meta: number, isGuest?: boolean) => Promise<void>
  /** "Quanto tem na conta hoje": ajusta o saldo inicial para o disponível bater. */
  setCurrentBalance: (saldoAtual: number, isGuest?: boolean) => Promise<{ ok: boolean; error?: string }>
  /** Convidado sai dos dados de exemplo e passa a guardar os próprios neste aparelho. */
  startGuestOwnData: () => Promise<void>
}

type OfflineState = {
  humor: HumorRegistro[]
  tasks: MobileTask[]
  habits: HabitoDiario[]
  guestOwnData?: boolean
  finance?: FinanceTx[]
  medicamentos?: Medicamento[]
  financeCards?: FinanceCard[]
  contasFixas?: ContaFixa[]
  contasAPagar?: ContaAPagar[]
  financeGoals?: FinanceGoal[]
  cashAccount?: CashAccount
}

async function writeOffline(state: OfflineState): Promise<void>
{
  const own = Boolean(state.guestOwnData)
  await saveOfflineBundle({
    updatedAt: new Date().toISOString(),
    humorJson: JSON.stringify(state.humor.filter((h) => !isDemoHumorRow(h))),
    tasksJson: JSON.stringify(state.tasks),
    habitsJson: JSON.stringify(state.habits),
    // Convidado com dados próprios: o aparelho guarda tudo, não só humor/tarefas/hábitos
    ...(own
      ? {
          ownData: true,
          financeJson: JSON.stringify(state.finance ?? []),
          medsJson: JSON.stringify(state.medicamentos ?? []),
          cardsJson: JSON.stringify(state.financeCards ?? []),
          fixasJson: JSON.stringify(state.contasFixas ?? []),
          billsJson: JSON.stringify(state.contasAPagar ?? []),
          goalsJson: JSON.stringify(state.financeGoals ?? []),
          cashJson: JSON.stringify(state.cashAccount ?? emptyCashAccount()),
        }
      : {}),
  })
}

function parseJsonList<T>(raw: string | undefined): T[]
{
  if (!raw) return []
  try
  {
    const v = JSON.parse(raw) as unknown
    return Array.isArray(v) ? (v as T[]) : []
  }
  catch
  {
    return []
  }
}

/** Metas de sono/proteína escolhidas nas boas-vindas ou em Preferências valem sobre o padrão. */
function applyHabitGoals(habits: HabitoDiario[]): HabitoDiario[]
{
  const goals = usePrefsStore.getState().prefs.habit_goals
  if (!goals) return habits
  return habits.map((h) =>
  {
    if (h.tipo === 'sono' && goals.sono) return { ...h, metaDiaria: goals.sono }
    if (h.tipo === 'proteina' && goals.proteina) return { ...h, metaDiaria: goals.proteina }
    return h
  })
}

function parseCachedHabits(raw: string | undefined): HabitoDiario[]
{
  if (!raw) return []
  try
  {
    const v = JSON.parse(raw) as HabitoDiario[]
    return Array.isArray(v) ? v : []
  }
  catch
  {
    return []
  }
}

async function loadWaterWeekDays(agua: HabitoDiario, today: string): Promise<Record<string, number>>
{
  const week = currentWeekIsos()
  const map: Record<string, number> = {}
  if (!isLocalHabitId(agua.id))
  {
    const rows = await fetchHabitHistoricoRows(agua.id, week[0]).catch(() => [])
    for (const row of rows)
    {
      map[row.data] = row.concluido
    }
  }
  map[today] = agua.progressoAtual
  return map
}

function aguaComCopos(agua: HabitoDiario, copos: number): HabitoDiario
{
  const today = localTodayIso()
  const ml = aguaMlPorCopo(agua)
  const n = Math.max(0, Math.round(copos))
  const registros = Array.from({ length: n }, () => ml)
  return {
    ...agua,
    progressoAtual: n,
    config: {
      ...(agua.config ?? {}),
      ultima_data: today,
      registros_ml: registros,
    },
  }
}

/** Toque duplo na web marca e desmarca o mesmo passo no mesmo instante. */
const ultimoToquePasso = new Map<string, number>()
/** Um refresh que saiu antes do banco confirmar não pode apagar a marca. */
const passosLocaisAte = new Map<string, number>()

function statusDosPassos(checklist: { feito: boolean }[]): TaskStatus | null
{
  if (checklist.length === 0) return null
  const feitos = checklist.filter((c) => c.feito).length
  if (feitos === checklist.length) return 'done'
  if (feitos > 0) return 'doing'
  return 'todo'
}

function comPassos(
  task: MobileTask,
  checklist: MobileTask['checklist'],
): Pick<MobileTask, 'checklist' | 'progresso' | 'status'>
{
  const feitos = checklist.filter((c) => c.feito).length
  const status = statusDosPassos(checklist) ?? task.status
  const progresso = checklist.length > 0 ? feitos / checklist.length : task.progresso
  return { checklist, progresso, status }
}

function segurarPassos(taskId: string, ms: number): void
{
  passosLocaisAte.set(taskId, Date.now() + ms)
}

function checklistLocalVence(taskId: string): boolean
{
  return (passosLocaisAte.get(taskId) ?? 0) > Date.now()
}

/** Grava no banco um passo que já está na lista local e troca o id dele pelo do banco. */
async function subirPasso(taskId: string, item: MobileTask['checklist'][number], statusAntes: TaskStatus): Promise<void>
{
  const tarefa = () => useDataStore.getState().tasks.find((t) => t.id === taskId)
  // tirado da lista antes de subir
  if (!tarefa()?.checklist.some((c) => c.id === item.id)) return
  segurarPassos(taskId, 20000)
  try
  {
    const saved = await insertSubtarefa(taskId, item.texto)
    const vivo = tarefa()?.checklist.find((c) => c.id === item.id)
    if (!vivo)
    {
      await deleteSubtarefa(taskId, saved.id)
      return
    }
    useDataStore.setState((s) => ({
      tasks: s.tasks.map((t) => (t.id === taskId
        ? { ...t, ...comPassos(t, t.checklist.map((c) => (c.id === item.id ? { ...saved, feito: c.feito } : c))) }
        : t)),
    }))
    if (vivo.feito) await toggleSubtarefa(taskId, saved.id, true)
    const depois = tarefa()
    if (depois && depois.status !== statusAntes) await persistTaskStatus(taskId, depois.status)
    segurarPassos(taskId, 1500)
  }
  catch
  {
    segurarPassos(taskId, 20000)
  }
}

function celebrarSeConcluiu(antes: MobileTask, status: TaskStatus): void
{
  if (status !== 'done' || antes.status === 'done') return
  void useTaskHabitsStore.getState().recordCompleted(antes)
  void cancelTaskReminder(antes.id).catch(() => undefined)
  rewardTaskDone(antes.titulo)
}

function nextAguaState(agua: HabitoDiario, delta: number): HabitoDiario
{
  const today = localTodayIso()
  const ml = aguaMlPorCopo(agua)
  const registros = aguaRegistrosHoje(agua, today, ml)
  if (delta > 0)
  {
    registros.push(ml)
  }
  else if (registros.length > 0)
  {
    registros.pop()
  }
  const next = Math.max(0, registros.length)
  return {
    ...agua,
    progressoAtual: next,
    config: {
      ...(agua.config ?? {}),
      ultima_data: today,
      registros_ml: registros,
    },
  }
}

export const useDataStore = create<DataState>((set, get) => ({
  loading: false,
  error: null,
  source: 'idle',
  guestOwnData: false,
  humor: [],
  tasks: [],
  finance: [],
  habits: [],
  waterWeekDays: {},
  medicamentos: [],
  cashAccount: emptyCashAccount(),
  financeCards: emptyFinanceCards(),
  contasFixas: [],
  contasAPagar: [],
  financeGoals: [],
  lastAxelCare: null,

  reset: () =>
  {
    set({
      humor: [],
      tasks: [],
      finance: [],
      habits: [],
      medicamentos: [],
      cashAccount: emptyCashAccount(),
      financeCards: emptyFinanceCards(),
      contasFixas: [],
      contasAPagar: [],
      financeGoals: [],
      lastAxelCare: null,
      source: 'idle',
      guestOwnData: false,
      error: null,
      loading: false,
    })
  },

  refreshAll: async ({ isGuest }) =>
  {
    set({ loading: true, error: null })
    const cached = await loadOfflineBundle()

    if (get().source === 'idle' && cached)
    {
      try
      {
        const humor = JSON.parse(cached.humorJson) as HumorRegistro[]
        const tasks = JSON.parse(cached.tasksJson) as MobileTask[]
        const habits = parseCachedHabits(cached.habitsJson)
        if (Array.isArray(humor) && Array.isArray(tasks))
        {
          set({
            humor,
            tasks,
            ...(habits.length ? { habits } : {}),
          })
        }
      }
      catch
      {
        /* cache inválido */
      }
    }

    try
    {
      if (useLocal(isGuest) && cached?.ownData)
      {
        // Dados do próprio convidado: nada de exemplo, tudo vem do aparelho
        const habits = applyHabitGoals(ensureSonoHabit(
          get().habits.length ? get().habits : parseCachedHabits(cached.habitsJson),
        ))
        const keep = get().guestOwnData
        let cash = emptyCashAccount()
        try
        {
          cash = cached.cashJson ? (JSON.parse(cached.cashJson) as CashAccount) : cash
        }
        catch
        {
          /* cache inválido */
        }
        set({
          humor: keep ? get().humor : parseJsonList<HumorRegistro>(cached.humorJson),
          tasks: keep ? get().tasks : parseJsonList<MobileTask>(cached.tasksJson),
          finance: keep ? get().finance : parseJsonList<FinanceTx>(cached.financeJson),
          habits,
          medicamentos: keep ? get().medicamentos : parseJsonList<Medicamento>(cached.medsJson),
          cashAccount: keep ? get().cashAccount : cash,
          financeCards: keep ? get().financeCards : parseJsonList<FinanceCard>(cached.cardsJson),
          contasFixas: keep ? get().contasFixas : parseJsonList<ContaFixa>(cached.fixasJson),
          contasAPagar: keep ? get().contasAPagar : parseJsonList<ContaAPagar>(cached.billsJson),
          financeGoals: keep ? get().financeGoals : parseJsonList<FinanceGoal>(cached.goalsJson),
          guestOwnData: true,
          source: 'demo',
          loading: false,
        })
        useBodyWeekStore.getState().hydrate()
        return
      }

      if (useLocal(isGuest))
      {
        const cachedHumor = (() =>
        {
          try
          {
            return JSON.parse((cached?.humorJson ?? '[]')) as HumorRegistro[]
          }
          catch
          {
            return [] as HumorRegistro[]
          }
        })()
        const liveReal = get().humor.filter((h) => !isDemoHumorRow(h))
        const cachedReal = (Array.isArray(cachedHumor) ? cachedHumor : []).filter(
          (h) => !isDemoHumorRow(h),
        )
        const byId = new Map<number, HumorRegistro>()
        for (const h of [...cachedReal, ...liveReal]) byId.set(h.id, h)
        const real = [...byId.values()]
        const demo = demoHumor()
        const humor = [
          ...real,
          ...demo.filter((d) => !real.some((r) => r.data === d.data)),
        ]
        // a pessoa começou os próprios dados enquanto isto carregava: não sobrescreve com exemplo
        if (get().guestOwnData)
        {
          set({ loading: false })
          return
        }
        const cachedHabits = parseCachedHabits(cached?.habitsJson)
        const keepHabits = get().habits.length > 0
          ? get().habits
          : (cachedHabits.length ? cachedHabits : demoHabits())
        const keepTasks = get().source === 'demo'
          ? get().tasks
          : demoTasks()
        const keepFinance = get().source === 'demo'
          ? get().finance
          : demoFinance()
        const keepCards = get().source === 'demo'
          ? get().financeCards
          : demoFinanceCards()
        // startOwn pode ter zerado os cartões no meio deste fetch
        if (get().guestOwnData)
        {
          set({ loading: false })
          return
        }
        set({
          humor,
          tasks: keepTasks,
          finance: keepFinance,
          habits: ensureSonoHabit(keepHabits),
          medicamentos: get().source === 'demo'
            ? get().medicamentos
            : demoMedicamentos(),
          cashAccount: get().source === 'demo' ? get().cashAccount : demoCashAccount(),
          financeCards: keepCards,
          contasFixas: get().source === 'demo'
            ? get().contasFixas
            : demoContasFixas(),
          contasAPagar: get().source === 'demo'
            ? get().contasAPagar
            : demoContasAPagar(),
          financeGoals: get().source === 'demo'
            ? get().financeGoals
            : demoFinanceGoals(),
          source: 'demo',
          loading: false,
        })
        await writeOffline({ humor: real, tasks: keepTasks, habits: ensureSonoHabit(keepHabits) })
        useBodyWeekStore.getState().hydrate()
        useBodyWeekStore.getState().seedDemoIfEmpty()
        return
      }

      const today = localTodayIso()
      // o saldo vem primeiro: os lançamentos baixados precisam cobrir desde a data dele
      const cashLido = await fetchCashAccount().catch(() => null)
      const [humor, tasks, finance, habitsRaw, medicamentosRaw, cards, fixas, bills] =
        await Promise.all([
          fetchHumorMes(90),
          fetchTarefas(),
          fetchDespesasComSaldo(cashLido?.desde),
          fetchHabitos().catch(() => [] as HabitoDiario[]),
          fetchMedicamentos().catch(() => [] as Medicamento[]),
          fetchFinanceCards().catch(() => [] as FinanceCard[]),
          fetchContasFixas().catch(() => [] as ContaFixa[]),
          fetchContasAPagar().catch(() => [] as ContaAPagar[]),
        ])
      let cash = cashLido ?? emptyCashAccount()
      if (cashLido && !cashLido.desde)
      {
        // registro antigo: congela o saldo que a pessoa vê hoje numa âncora, para ele
        // parar de mudar quando um lançamento antigo sai da lista baixada
        cash = ancorarSaldo(computeSaldoDisponivel(cashLido, finance, fixas).disponivel, finance)
        void upsertCashAccount(cash).catch(() => undefined)
      }

      await ensureAguaHabit().catch(() => null)
      const remoteHabits = await fetchHabitos().catch(() => habitsRaw)
      const localHabits = get().habits.length > 0
        ? get().habits
        : parseCachedHabits(cached?.habitsJson)
      const merged = mergeHabitosAfterFetch(
        localHabits,
        remoteHabits.length ? remoteHabits : starterHabits(),
        today,
      )
      let habits = applyHabitGoals(ensureSonoHabit(merged))

      for (const h of remoteHabits)
      {
        if (isLocalHabitId(h.id) || !habitoPrecisaReset(h, today)) continue
        const live = habits.find((m) => m.id === h.id)
        if (live?.config?.ultima_data === today) continue
        const diaAnterior = typeof h.config?.ultima_data === 'string' ? h.config.ultima_data : undefined
        if (diaAnterior && diaAnterior !== today && h.progressoAtual > 0)
        {
          await upsertHabitHistoricoCups(h.id, h.progressoAtual, diaAnterior).catch(() => null)
        }
        const config = configAposResetDiario(h.config, today, h.tipo)
        await syncAguaProgress(h.id, 0, config).catch(() => null)
      }

      const agua = findHabit(habits, 'agua')
      // copo que ficou só no aparelho (servidor falhou antes): reenvia o valor do dia
      const aguaRemote = agua ? remoteHabits.find((h) => h.id === agua.id) : undefined
      if (
        agua && aguaRemote && !isLocalHabitId(agua.id)
        && agua.config?.ultima_data === today
        && agua.progressoAtual > (aguaRemote.config?.ultima_data === today ? aguaRemote.progressoAtual : 0)
      )
      {
        await syncAguaProgress(agua.id, agua.progressoAtual, agua.config ?? {}).catch(() => null)
        void saveHabitDay('agua', agua.progressoAtual, { habitoId: agua.id, remote: true, iso: today })
      }
      const waterWeekDays = agua ? await loadWaterWeekDays(agua, today) : {}

      // metas vêm do banco (antes: sempre [] e o que a pessoa criou sumia)
      const goals = await fetchFinanceGoals().catch(() => get().financeGoals)
      // o que ainda está na fila offline vale mais que a cópia do servidor
      const locais = get().tasks
      const pendentes = locais.filter((t) => isPending('task', t.id))
      const tarefas = [
        ...pendentes.filter((t) => !tasks.some((r) => r.id === t.id)),
        ...tasks.map((r) =>
        {
          const pendente = pendentes.find((t) => t.id === r.id)
          if (pendente) return pendente
          if (!checklistLocalVence(r.id)) return r
          const local = locais.find((t) => t.id === r.id)
          if (!local) return r
          return {
            ...r,
            checklist: local.checklist,
            status: local.status,
            progresso: local.progresso,
          }
        }),
      ].filter((t) => !isPending('task-archive', t.id))
      set({
        humor,
        tasks: tarefas,
        finance,
        habits,
        waterWeekDays,
        medicamentos: medicamentosRaw,
        cashAccount: cash,
        financeCards: cards.filter((c) => !isDemoFinanceCard(c)),
        contasFixas: fixas,
        contasAPagar: bills,
        financeGoals: goals,
        source: 'remote',
        loading: false,
      })
      await writeOffline({ humor, tasks: tarefas, habits })
      useBodyWeekStore.getState().hydrate()
    }
    catch (e)
    {
      const msg = friendlyError(e, 'Falha ao sincronizar')
      set({
        error: msg,
        loading: false,
      })
    }
  },

  addHumor: async (humor, nota, isGuest) =>
  {
    const care = pickMoodCareMessage(humor)
    hapticLight()

    if (useLocal(isGuest))
    {
      const row: HumorRegistro = {
        id: Date.now(),
        data: localTodayIso(),
        humor,
        nota: nota || null,
        created_at: new Date().toISOString(),
      }
      const next = [row, ...get().humor.filter((h) =>
        !((h.data || '').slice(0, 10) === row.data && !isDemoHumorRow(h)),
      )]
      set({ humor: next, lastAxelCare: care })
      await writeOffline(get())
      useActivityStore.getState().markAction('mood')
      fillAdventureEnergy('mood')
      return
    }
    const saved = await registrarHumor({ humor, nota })
    const next = [saved, ...get().humor.filter((h) => h.id !== saved.id)]
    set({
      humor: next,
      lastAxelCare: care,
    })
    await writeOffline(get())
    useActivityStore.getState().markAction('mood')
    fillAdventureEnergy('mood')
  },

  clearHumorNote: async (id, isGuest) =>
  {
    const next = get().humor.map((h) => (h.id === id ? { ...h, nota: null } : h))
    if (useLocal(isGuest))
    {
      set({ humor: next })
      await writeOffline(get())
      return
    }
    await limparNotaHumor(id)
    set({ humor: next })
    await writeOffline(get())
  },

  addTask: async (titulo, isGuest, notas, extra) =>
  {
    const prioridade = extra?.prioridade ?? 2
    const estimativaMinutos = extra?.estimativaMinutos ?? 30
    const horaMinutos = extra?.horaMinutos ?? null
    const dataVencimento =
      extra && Object.prototype.hasOwnProperty.call(extra, 'dataVencimento')
        ? extra.dataVencimento ?? null
        : localTodayIso()
    const status = extra?.status ?? 'todo'
    const checklist = (extra?.checklist ?? []).map((t) => t.trim()).filter(Boolean)

    const localTask = (): MobileTask => ({
        id: localId(),
        titulo,
        status,
        dataVencimento,
        horaMinutos,
        estimativaMinutos,
        progresso: status === 'done' ? 1 : status === 'doing' ? 0.4 : 0,
        checklist: checklist.map((texto, i) => ({
          id: `c-${Date.now()}-${i}`,
          texto,
          feito: false,
        })),
        anotacao: notas || '',
        prioridade,
        criadoEm: new Date().toISOString(),
      })
    const t = localTask()
    set({ tasks: [t, ...get().tasks] })
    await writeOffline(get())
    if (useLocal(isGuest)) return
    // Marca como pendente antes da rede para um refreshAll paralelo não apagar a tarefa local.
    await enqueue('task', t.id)
    // A tela não espera a rede. Se o servidor demorar, a tarefa já está salva no aparelho.
    void (async () =>
    {
      try
      {
        const saved = await Promise.race([
          createTarefa(titulo, notas, {
            dataVencimento,
            horaMinutos,
            estimativaMinutos,
            prioridade,
            status,
          }),
          new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000)),
        ])
        // um refresh no meio do envio não pode trazer a tarefa ainda sem os passos
        if (checklist.length > 0) segurarPassos(saved.id, 20000)
        await dropPending('task', t.id)
        const current = get().tasks
        const hasLocal = current.some((x) => x.id === t.id)
        const hasSaved = current.some((x) => x.id === saved.id)
        const nextTasks = hasLocal
          ? current.map((x) => (x.id === t.id ? { ...saved, checklist: x.checklist } : x))
          : hasSaved
            ? current
            : [saved, ...current]
        set({ tasks: nextTasks })
        await writeOffline(get())
        // os passos já estão na tela: cada um só troca o id local pelo do banco
        for (const item of t.checklist) await subirPasso(saved.id, item, saved.status)
        if (checklist.length > 0) await writeOffline(get())
      }
      catch (e)
      {
        console.warn('[task] não sincronizou agora:', e instanceof Error ? e.message : e)
        await enqueue('task', t.id)
        await writeOffline(get())
      }
    })()
  },

  addExpenseFromText: async (text, isGuest, opts) =>
  {
    const rawTitle = (opts?.lido?.titulo ?? text).trim()
    const parsed = opts?.lido && Number.isFinite(opts.lido.valor) && opts.lido.valor >= 0
      ? {
          titulo: opts.lido.titulo.trim() || (opts.tipo === 'receita' ? 'Receita' : 'Gasto'),
          valor: Math.max(0, opts.lido.valor),
        }
      : parseExpenseQuick(text) ?? (rawTitle ? { titulo: rawTitle, valor: 0 } : null)
    if (!parsed) return { ok: false, error: 'Informe o valor ou o que foi o gasto' }

    const tipo = opts?.tipo === 'receita' ? 'receita' : 'despesa'
    const formaPagamento = opts?.formaPagamento
    const cardId = opts?.cardId

    if (useLocal(isGuest))
    {
      const tx: FinanceTx = {
        id: localId(),
        titulo: parsed.titulo,
        valor: parsed.valor,
        categoria: opts?.categoria ?? 'outros',
        data: opts?.data || localTodayIso(),
        tipo,
        cardId,
        formaPagamento,
        folderId: opts?.folderId,
        escopo: opts?.escopo ?? 'pessoal',
        pagoContaCasal: Boolean(opts?.pagoContaCasal && opts?.escopo !== 'casal'),
        grupoParcela: opts?.grupoParcela,
        accountId: opts?.accountId,
        transferPairId: opts?.transferPairId,
        divisao: opts?.divisao,
      }
      if (opts?.accountId || opts?.transferPairId || opts?.divisao)
      {
        useFinanceExtrasStore.getState().bindTxExtras(tx.id, {
          accountId: opts?.accountId,
          transferPairId: opts?.transferPairId,
          divisao: opts?.divisao,
        })
      }
      set({ finance: [tx, ...get().finance] })
      void writeOffline(get())
      useGamificationStore.getState().grantXp(8, tipo === 'receita' ? 'Receita lançada' : 'Gasto lançado', parsed.titulo)
      useGamificationStore.getState().unlockIf('finance_log')
      useActivityStore.getState().markAction('finance')
      return { ok: true, txId: tx.id }
    }

    try
    {
      const saved = await addDespesa({
        ...parsed,
        categoria: opts?.categoria,
        data: opts?.data,
        tipo,
        formaPagamento,
        cardId,
        folderId: opts?.folderId,
        escopo: opts?.escopo,
        pagoContaCasal: opts?.pagoContaCasal,
        partnerWorkspaceId: opts?.partnerWorkspaceId,
        grupoParcela: opts?.grupoParcela,
      })
      const enriched: FinanceTx = {
        ...saved,
        accountId: opts?.accountId ?? saved.accountId,
        transferPairId: opts?.transferPairId ?? saved.transferPairId,
        divisao: opts?.divisao ?? saved.divisao,
      }
      if (opts?.accountId || opts?.transferPairId || opts?.divisao)
      {
        useFinanceExtrasStore.getState().bindTxExtras(saved.id, {
          accountId: opts?.accountId,
          transferPairId: opts?.transferPairId,
          divisao: opts?.divisao,
        })
      }
      set({ finance: [enriched, ...get().finance] })
      useGamificationStore.getState().grantXp(8, tipo === 'receita' ? 'Receita lançada' : 'Gasto lançado', parsed.titulo)
      useGamificationStore.getState().unlockIf('finance_log')
      useActivityStore.getState().markAction('finance')
      return { ok: true, txId: saved.id }
    }
    catch (e)
    {
      return { ok: false, error: friendlyError(e, 'Erro ao salvar') }
    }
  },

  commitDump: async (text, isGuest) =>
  {
    const items = classifyDump(text, { ref: new Date() })
    if (items.length === 0) return { ok: false, error: 'Escreva ao menos uma linha' }
    return get().commitDumpItems(items, isGuest)
  },

  commitDumpItems: async (items, isGuest) =>
  {
    const counts = emptyDumpCounts()
    let count = 0
    const done = (ok: boolean, error?: string) => ({ ok, error, count, counts })
    if (items.length === 0) return done(false, 'Nada para salvar')

    for (const item of items)
    {
      const titulo = item.titulo.trim() || item.linha.trim()
      if (!titulo) continue

      // "academia seg qua sex 7h": com repetição dita vira bloco do Meu Mundo, não tarefa solta
      const fala = item.kind === 'tarefa' || item.kind === 'lembrete' ? parseBlocoFala(item.linha) : null
      if (fala)
      {
        await useMeuMundoStore.getState().save({
          ...fala,
          id: newBlocoId(),
          tipo: fala.horaMinutos == null ? 'flexivel' : 'fixo',
          dataInicio: localTodayIso(),
          repeteAte: null,
          avisoMinutos: fala.horaMinutos == null ? null : 10,
          avisoFim: false,
          cor: null,
          categoria: null,
        })
        counts.tarefa += 1
        count += 1
        continue
      }

      if (item.kind === 'tarefa' || item.kind === 'lembrete')
      {
        const lembrete = item.kind === 'lembrete'
        const dataItem = item.data ?? localTodayIso()
        // sem tela para perguntar (Anotar na notificação, Planejar amanhã): vale a sugestão do SunFy
        // (hábito da pessoa > regra). Um "me lembra às 22h" avisa na hora.
        const aviso = sugerirAvisos({
          texto: lembrete && !/^(?:me\s+lembr|lembr|n[aã]o\s+esque)/i.test(item.linha.trim()) ? `lembrar ${item.linha}` : item.linha,
          titulo,
          date: dataItem,
          horaMinutos: item.horaMinutos,
          preferencias: await lerPreferenciasAviso(),
        })
        // tarefa comum sem hora dita ("comprar arroz") não ganha aviso sozinha: só quem tem horário
        const avisos = aviso && !(aviso.categoria === 'tarefa' && item.horaMinutos == null)
          ? aviso.opcoes.filter((o) => aviso.sugeridas.includes(o.id)).map((o) => o.at) : []
        const notas = [lembrete ? DUMP_REMINDER_TAG : '', ...marcasDeAviso(avisos)].filter(Boolean).join('\n')
        await get().addTask(titulo, isGuest, notas || undefined, {
          // sem data dita, a tarefa entra em hoje (como o Dump sempre fez), e o Axel encaixa no dia
          dataVencimento: dataItem,
          horaMinutos: item.horaMinutos,
          checklist: item.checklist,
        })
        // o aviso em si é agendado por useTaskAvisos, que lê as linhas AVISO: das tarefas
        if (avisos.length > 0) void ensureAvisoPermission()
      }
      else if (item.kind === 'conta')
      {
        const res = await get().addContaAPagar({
          titulo,
          valor: item.valor ?? 0,
          vencimento: item.data ?? localTodayIso(),
          categoria: item.categoria,
        }, isGuest)
        if (!res.ok) return done(false, res.error)
      }
      else
      {
        const receita = item.kind === 'receita'
        const res = await get().addExpenseFromText(item.linha, isGuest, {
          lido: { titulo, valor: item.valor ?? 0 },
          tipo: receita ? 'receita' : 'despesa',
          categoria: item.categoria ?? 'outros',
          data: item.data ?? localTodayIso(),
          formaPagamento: receita ? 'pix' : 'debito',
        })
        if (!res.ok) return done(false, res.error)
      }
      counts[item.kind] += 1
      count += 1
    }
    return done(true)
  },

  addContaAPagar: async (input, isGuest) =>
  {
    const titulo = input.titulo.trim()
    if (!titulo || !(input.valor > 0)) return { ok: false, error: 'Informe nome e valor da conta' }
    const vencimento = /^\d{4}-\d{2}-\d{2}$/.test(input.vencimento) ? input.vencimento : localTodayIso()
    if (useLocal(isGuest))
    {
      const bill: ContaAPagar = { id: Date.now() + Math.floor(Math.random() * 1000), titulo, valor: input.valor, vencimento, status: 'aberta' }
      set({ contasAPagar: [...get().contasAPagar, bill] })
      useActivityStore.getState().markAction('finance')
      return { ok: true, id: bill.id }
    }
    try
    {
      const saved = await insertContaAPagar({ titulo, valor: input.valor, vencimento, categoria: input.categoria ?? null })
      set({ contasAPagar: [...get().contasAPagar, saved] })
      useActivityStore.getState().markAction('finance')
      return { ok: true, id: saved.id }
    }
    catch (e)
    {
      return { ok: false, error: friendlyError(e, 'Não consegui salvar a conta') }
    }
  },

  toggleTaskCheck: async (taskId, subId, feito, isGuest) =>
  {
    const chave = `${taskId}:${subId}`
    const agora = Date.now()
    if (agora - (ultimoToquePasso.get(chave) ?? 0) < 400) return
    ultimoToquePasso.set(chave, agora)

    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    const item = current.checklist.find((c) => c.id === subId)
    if (!item || item.feito === feito) return

    const checklist = current.checklist.map((c) => (c.id === subId ? { ...c, feito } : c))
    const next = comPassos(current, checklist)
    segurarPassos(taskId, 20000)
    hapticLight()
    set({
      tasks: get().tasks.map((t) => (t.id === taskId ? { ...t, ...next } : t)),
    })
    celebrarSeConcluiu(current, next.status)

    if (useLocal(isGuest) || taskId.startsWith('local-') || subId.startsWith('c-')) return
    try
    {
      await toggleSubtarefa(taskId, subId, feito)
      if (next.status !== current.status) await persistTaskStatus(taskId, next.status)
      segurarPassos(taskId, 1500)
    }
    catch
    {
      segurarPassos(taskId, 20000)
    }
  },

  toggleTaskDone: async (taskId, isGuest) =>
  {
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    const done = current.status !== 'done'
    hapticLight()
    set({
      tasks: get().tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: done ? 'done' : 'todo',
              progresso: done ? 1 : 0,
              anotacao: stampEvoPct(t.anotacao, done ? 100 : 0),
            }
          : t,
      ),
    })

    if (done)
    {
      void useTaskHabitsStore.getState().recordCompleted(current)
      void cancelTaskReminder(taskId).catch(() => undefined)
      rewardTaskDone(current.titulo)

      const intervalDays = metaDaTarefa(current.anotacao).intervalDays
      if (intervalDays && intervalDays > 0)
      {
        const nextDue = nextElasticDueIso(localTodayIso(), intervalDays)
        const titleNorm = current.titulo.trim().toLowerCase()
        const alreadyOpen = get().tasks.some((t) =>
          t.id !== current.id
          && t.status !== 'done'
          && t.titulo.trim().toLowerCase() === titleNorm
          && metaDaTarefa(t.anotacao).intervalDays === intervalDays)
        if (!alreadyOpen)
        {
          void get().addTask(current.titulo, isGuest, current.anotacao || undefined, {
            dataVencimento: nextDue,
            horaMinutos: current.horaMinutos,
            estimativaMinutos: current.estimativaMinutos,
            prioridade: current.prioridade,
            checklist: current.checklist.map((c) => c.texto),
          })
        }
      }
    }

    if (useLocal(isGuest) || taskId.startsWith('local-')) return
    const next = get().tasks.find((t) => t.id === taskId)
    if (next) await syncOrQueue('task', taskId, () => pushTarefaState(next))
  },

  setTaskStatus: async (taskId, status, isGuest) =>
  {
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current || current.status === status) return
    hapticLight()
    if (status === 'done') void cancelTaskReminder(taskId).catch(() => undefined)
    set({
      tasks: get().tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status,
              progresso: status === 'done' ? 1 : status === 'doing' ? Math.max(t.progresso, 0.4) : 0,
            }
          : t,
      ),
    })
    if (status === 'done' && current.status !== 'done')
    {
      void useTaskHabitsStore.getState().recordCompleted(current)
      rewardTaskDone(current.titulo)
    }
    if (useLocal(isGuest) || taskId.startsWith('local-')) return
    await syncOrQueue('task', taskId, () => persistTaskStatus(taskId, status))
  },

  addWaterCup: async (isGuest) =>
  {
    let agua = findHabit(get().habits, 'agua')
    if (!agua) return

    if (!useLocal(isGuest) && isLocalHabitId(agua.id))
    {
      const ensured = await ensureAguaHabit().catch(() => null)
      if (ensured)
      {
        agua = ensured
        set({
          habits: get().habits.map((h) => (h.tipo === 'agua' ? ensured : h)),
        })
      }
    }

    const updated = nextAguaState(agua, 1)
    const today = localTodayIso()
    hapticLight()
    set({
      habits: get().habits.map((h) => (h.id === agua!.id ? updated : h)),
      waterWeekDays: { ...get().waterWeekDays, [today]: updated.progressoAtual },
    })
    useWaterLogStore.getState().recordSip(updated.progressoAtual)
    void saveHabitDay('agua', updated.progressoAtual, { habitoId: updated.id, remote: !useLocal(isGuest), iso: today })
    useActivityStore.getState().markAction('water')
    fillAdventureEnergy('water')

    // aparelho primeiro: o copo nunca se perde se o servidor falhar
    await writeOffline(get())
    if (useLocal(isGuest) || isLocalHabitId(updated.id)) return

    try
    {
      await syncAguaProgress(updated.id, updated.progressoAtual, updated.config ?? {})
    }
    catch (e)
    {
      // fica salvo localmente; a próxima busca mantém o valor do dia (mergeHabitosAfterFetch)
      console.warn('[agua] não sincronizou agora:', e instanceof Error ? e.message : e)
    }
  },

  setWaterCups: async (copos, isGuest) =>
  {
    let agua = findHabit(get().habits, 'agua')
    if (!agua) return
    const antes = agua.progressoAtual
    const alvo = Math.max(0, Math.round(copos))
    if (alvo === antes) return

    if (!useLocal(isGuest) && isLocalHabitId(agua.id))
    {
      const ensured = await ensureAguaHabit().catch(() => null)
      if (ensured)
      {
        agua = ensured
        set({
          habits: get().habits.map((h) => (h.tipo === 'agua' ? ensured : h)),
        })
      }
    }

    const updated = aguaComCopos(agua, alvo)
    const today = localTodayIso()
    hapticLight()
    set({
      habits: get().habits.map((h) => (h.id === agua!.id ? updated : h)),
      waterWeekDays: { ...get().waterWeekDays, [today]: updated.progressoAtual },
    })
    useWaterLogStore.getState().recordSip(updated.progressoAtual)
    void saveHabitDay('agua', updated.progressoAtual, { habitoId: updated.id, remote: !useLocal(isGuest), iso: today })
    if (alvo > antes)
    {
      useActivityStore.getState().markAction('water')
      fillAdventureEnergy('water')
    }

    await writeOffline(get())
    if (useLocal(isGuest) || isLocalHabitId(updated.id)) return

    try
    {
      await syncAguaProgress(updated.id, updated.progressoAtual, updated.config ?? {})
    }
    catch (e)
    {
      console.warn('[agua] não sincronizou agora:', e instanceof Error ? e.message : e)
    }
  },

  removeWaterCup: async (isGuest) =>
  {
    const agua = findHabit(get().habits, 'agua')
    if (!agua || agua.progressoAtual <= 0) return
    const updated = nextAguaState(agua, -1)
    const today = localTodayIso()
    hapticLight()
    set({
      habits: get().habits.map((h) => (h.id === agua.id ? updated : h)),
      waterWeekDays: { ...get().waterWeekDays, [today]: updated.progressoAtual },
    })
    useWaterLogStore.getState().recordSip(updated.progressoAtual)
    void saveHabitDay('agua', updated.progressoAtual, { habitoId: updated.id, remote: !useLocal(isGuest), iso: today })

    // aparelho primeiro: o copo nunca se perde se o servidor falhar
    await writeOffline(get())
    if (useLocal(isGuest) || isLocalHabitId(updated.id)) return

    try
    {
      await syncAguaProgress(updated.id, updated.progressoAtual, updated.config ?? {})
    }
    catch (e)
    {
      // fica salvo localmente; a próxima busca mantém o valor do dia (mergeHabitosAfterFetch)
      console.warn('[agua] não sincronizou agora:', e instanceof Error ? e.message : e)
    }
  },

  patchAguaHabit: async (patch, isGuest) =>
  {
    const agua = findHabit(get().habits, 'agua')
    if (!agua) return
    const next: HabitoDiario = {
      ...agua,
      metaDiaria: patch.metaDiaria ?? agua.metaDiaria,
      mlPorCopo: patch.mlPorCopo ?? agua.mlPorCopo,
      config: {
        ...(agua.config ?? {}),
        ...(patch.mlPorCopo != null ? { ml_por_copo: patch.mlPorCopo } : {}),
        ...(patch.metaMl != null ? { meta_ml: patch.metaMl } : {}),
        ...(patch.exibir != null ? { exibir_agua: patch.exibir } : {}),
      },
    }
    set({
      habits: get().habits.map((h) => (h.id === agua.id ? next : h)),
    })
    if (useLocal(isGuest) || agua.id.startsWith('h-'))
    {
      await writeOffline(get())
      return
    }
    await patchHabitoAgua(
      agua.id,
      {
        metaDiaria: next.metaDiaria,
        mlPorCopo: next.mlPorCopo,
      },
      next.config,
    )
    await writeOffline(get())
  },

  patchTreinoConfig: async (config, isGuest) =>
  {
    const treino = findHabit(get().habits, 'treino')
    if (!treino) return
    const next: HabitoDiario = { ...treino, config }
    set({
      habits: get().habits.map((h) => (h.id === treino.id ? next : h)),
    })
    if (useLocal(isGuest) || isLocalHabitId(treino.id))
    {
      await writeOffline(get())
      return
    }
    await patchHabitoConfig(treino.id, config)
    await writeOffline(get())
  },

  addProteinGrams: async (grams, isGuest) =>
  {
    const prot = findHabit(get().habits, 'proteina')
    if (!prot) return
    const next = prot.progressoAtual + grams
    hapticLight()
    set({
      habits: get().habits.map((h) =>
        h.id === prot.id ? { ...h, progressoAtual: next } : h,
      ),
    })
    void saveHabitDay('proteina', next, { habitoId: prot.id, remote: !useLocal(isGuest) })
    if (useLocal(isGuest) || prot.id.startsWith('h-')) return
    await bumpHabitoProgress(prot.id, next)
  },

  setSleepHours: async (hours, isGuest) =>
  {
    const rounded = Math.round(hours * 2) / 2
    let habits = ensureSonoHabit(get().habits)
    if (habits !== get().habits) set({ habits })
    const sono = findHabit(habits, 'sono')
    if (!sono) return
    hapticLight()
    set({
      habits: get().habits.map((h) =>
        h.id === sono.id ? { ...h, progressoAtual: rounded } : h,
      ),
    })
    useBodyWeekStore.getState().recordSleep(rounded)
    void saveHabitDay('sono', rounded, { habitoId: sono.id, remote: !useLocal(isGuest) })
    if (useLocal(isGuest) || sono.id.startsWith('h-'))
    {
      await writeOffline(get())
      return
    }
    await bumpHabitoProgress(sono.id, rounded)
    await writeOffline(get())
  },

  toggleTreinoDone: async (isGuest) =>
  {
    const treino = findHabit(get().habits, 'treino')
    if (!treino) return
    const next = treino.progressoAtual >= treino.metaDiaria ? 0 : treino.metaDiaria
    hapticLight()
    set({
      habits: get().habits.map((h) =>
        h.id === treino.id ? { ...h, progressoAtual: next } : h,
      ),
    })
    useBodyWeekStore.getState().recordWorkout(next > 0)
    void saveHabitDay('treino', next > 0 ? 1 : 0, { habitoId: treino.id, remote: !useLocal(isGuest) })
    if (useLocal(isGuest) || treino.id.startsWith('h-')) return
    await bumpHabitoProgress(treino.id, next)
  },

  toggleMedicamento: async (id, isGuest) =>
  {
    const med = get().medicamentos.find((m) => m.id === id)
    if (!med) return
    const next = !med.tomado
    hapticLight()
    set({
      medicamentos: get().medicamentos.map((m) =>
        m.id === id ? { ...m, tomado: next } : m,
      ),
    })
    if (useLocal(isGuest)) return
    try
    {
      await toggleMedicamentoTomado(id, next)
    }
    catch
    {
      /* mantém estado otimista em demo/offline */
    }
  },

  setFinanceCardStatus: (cardId, status) =>
  {
    hapticLight()
    set({
      financeCards: get().financeCards.map((c) =>
        c.id === cardId ? { ...c, status } : c,
      ),
    })
    const card = get().financeCards.find((c) => c.id === cardId)
    if (card && remoteEnabled())
    {
      void updateFinanceCardRow(card).catch((e) => set({ error: `Cartão não salvo: ${friendlyError(e, 'tente de novo')}` }))
    }
  },

  updateFinanceCard: (cardId, patch) =>
  {
    hapticLight()
    set({
      financeCards: get().financeCards.map((c) =>
        c.id === cardId ? { ...c, ...patch, id: c.id } : c,
      ),
    })
    // só "faturaAberta" mudou: não vai ao banco (é recalculada das compras do cartão)
    const persisted = Object.keys(patch).some((k) => k !== 'faturaAberta')
    const card = get().financeCards.find((c) => c.id === cardId)
    if (persisted && card && remoteEnabled())
    {
      void updateFinanceCardRow(card).catch((e) => set({ error: `Cartão não salvo: ${friendlyError(e, 'tente de novo')}` }))
    }
  },

  addFinanceCard: (input) =>
  {
    hapticLight()
    const card: FinanceCard = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      nome: input.nome.trim(),
      limite: input.limite,
      diaVencimento: input.diaVencimento,
      status: 'ativo',
      bandeira: input.bandeira ?? 'mastercard',
      tipoGradiente: input.tipoGradiente ?? 'copper',
      numeroMascarado:
        input.numeroMascarado
        ?? `•••• ${String(Math.floor(1000 + Math.random() * 9000))}`,
      titular: input.titular?.trim() || input.nome.trim() || 'Titular',
      faturaAberta: 0,
    }
    set({ financeCards: [...get().financeCards, card] })
    if (remoteEnabled())
    {
      void insertFinanceCard(card).catch((e) =>
      {
        // não conseguiu salvar: tira da tela para não enganar
        set({
          financeCards: get().financeCards.filter((c) => c.id !== card.id),
          error: `Cartão não salvo: ${friendlyError(e, 'tente de novo')}`,
        })
      })
    }
    return card
  },

  removeFinanceCard: (cardId) =>
  {
    hapticLight()
    const before = get().financeCards
    set({
      financeCards: before.filter((c) => c.id !== cardId),
    })
    if (remoteEnabled())
    {
      void deleteFinanceCard(cardId).catch((e) => set({
        financeCards: before,
        error: `Não consegui remover o cartão: ${friendlyError(e, 'tente de novo')}`,
      }))
    }
  },

  moveTaskBucket: async (taskId, bucket, isGuest) =>
  {
    const due = dueDateForBucket(bucket)
    set({
      tasks: get().tasks.map((t) =>
        t.id === taskId ? { ...t, dataVencimento: due } : t,
      ),
    })
    useGamificationStore.getState().logEvent(
      'decision',
      'Tarefa movida',
      `${taskId} → ${bucket}`,
    )
    if (useLocal(isGuest) || taskId.startsWith('local-')) return
    await updateTarefaDue(taskId, due)
  },

  importFinanceRows: async (rows, isGuest, opts) =>
  {
    const dedupe = opts?.dedupe !== false
    const plan = dedupe
      ? planImport(rows, get().finance)
      : { toInsert: rows.map((row) => ({ row, hash: undefined as string | undefined })), duplicates: [] }
    let imported = 0
    let duplicates = plan.duplicates.length
    let failed = 0
    for (const { row, hash } of plan.toInsert)
    {
      const categoria = (row.categoria as FinanceCategory) || 'outros'
      if (useLocal(isGuest))
      {
        set({ finance: [{ id: localId(), titulo: row.descricao, valor: row.valor, categoria, data: row.data, tipo: row.tipo }, ...get().finance] })
        imported += 1
        continue
      }
      try
      {
        const saved = await addDespesa({
          titulo: row.descricao,
          valor: row.valor,
          data: row.data,
          tipo: row.tipo,
          categoria,
          importHash: hash,
        })
        set({ finance: [saved, ...get().finance] })
        imported += 1
      }
      catch (e)
      {
        // já estava no banco (mesma impressão digital): conta como repetido, não como erro.
        // Antes, qualquer erro virava um lançamento só local que sumia ao reabrir.
        if (e instanceof DuplicateImportError) duplicates += 1
        else failed += 1
      }
    }
    return { imported, duplicates, failed }
  },

  updateFinanceTx: async (id, patch, isGuest) =>
  {
    const before = get().finance
    const current = before.find((t) => t.id === id)
    if (!current) return { ok: false, error: 'Lançamento não encontrado' }
    if (patch.valor != null && !(patch.valor >= 0)) return { ok: false, error: 'O valor não pode ser negativo' }
    set({ finance: before.map((t) => (t.id === id ? { ...t, ...patch } : t)) })
    if (useLocal(isGuest) || id.startsWith('local-')) return { ok: true }
    try
    {
      await updateDespesa(id, patch)
      return { ok: true }
    }
    catch (e)
    {
      set({ finance: before })
      return { ok: false, error: friendlyError(e, 'Não consegui salvar') }
    }
  },

  removeFinanceTxs: async (ids, isGuest) =>
  {
    const before = get().finance
    const drop = new Set(ids)
    set({ finance: before.filter((t) => !drop.has(t.id)) })
    if (useLocal(isGuest))
    {
      await writeOffline(get())
      return { ok: true }
    }
    try
    {
      await deleteDespesas(ids)
      await writeOffline(get())
      return { ok: true }
    }
    catch (e)
    {
      set({ finance: before })
      return { ok: false, error: friendlyError(e, 'Não consegui apagar') }
    }
  },

  resetCurrentMonth: async (isGuest) =>
  {
    const mesAtual = localTodayIso().slice(0, 7)
    const beforeFinance = get().finance
    const beforeCash = get().cashAccount
    const ids = beforeFinance
      .filter((t) => String(t.data ?? '').slice(0, 7) === mesAtual)
      .map((t) => t.id)
    const drop = new Set(ids)

    set({
      finance: beforeFinance.filter((t) => !drop.has(t.id)),
      // recomeça do zero no primeiro dia do mês (os lançamentos do mês foram apagados)
      cashAccount: { saldoInicial: 0, desde: `${mesAtual}-01` },
    })

    if (useLocal(isGuest))
    {
      await writeOffline(get())
      return { ok: true, removed: ids.length }
    }

    try
    {
      if (ids.length > 0) await deleteDespesas(ids)
      await upsertCashAccount(get().cashAccount)
      await writeOffline(get())
      return { ok: true, removed: ids.length }
    }
    catch (e)
    {
      set({ finance: beforeFinance, cashAccount: beforeCash })
      return { ok: false, removed: 0, error: friendlyError(e, 'Não consegui recomeçar o mês') }
    }
  },

  removeFinanceTx: async (id, isGuest) =>
  {
    const before = get().finance
    set({ finance: before.filter((t) => t.id !== id) })
    if (useLocal(isGuest) || id.startsWith('local-')) return { ok: true }
    try
    {
      await deleteDespesa(id)
      return { ok: true }
    }
    catch (e)
    {
      set({ finance: before })
      return { ok: false, error: friendlyError(e, 'Não consegui apagar') }
    }
  },

  addFinanceGoal: (titulo, meta) =>
  {
    const tempId = -Date.now()
    const goal: FinanceGoal = {
      id: tempId,
      titulo: titulo.trim(),
      meta,
      atual: 0,
    }
    set({ financeGoals: [goal, ...get().financeGoals] })
    if (!remoteEnabled()) return
    // antes a meta nunca era salva; agora troca o id provisório pelo do banco
    void insertFinanceGoal(goal.titulo, meta)
      .then((saved) => set({ financeGoals: get().financeGoals.map((g) => (g.id === tempId ? saved : g)) }))
      .catch((e) => set({
        financeGoals: get().financeGoals.filter((g) => g.id !== tempId),
        error: `Meta não salva: ${friendlyError(e, 'tente de novo')}`,
      }))
  },

  contributeFinanceGoal: async (id, valor) =>
  {
    const goal = get().financeGoals.find((g) => g.id === id)
    if (!goal) return { ok: false, error: 'Meta não encontrada' }
    return get().updateFinanceGoal(id, { atual: Math.max(0, Math.round((goal.atual + valor) * 100) / 100) })
  },

  updateFinanceGoal: async (id, patch) =>
  {
    const before = get().financeGoals
    const goal = before.find((g) => g.id === id)
    if (!goal) return { ok: false, error: 'Meta não encontrada' }
    const next = { ...goal, ...patch }
    set({ financeGoals: before.map((g) => (g.id === id ? next : g)) })
    if (!remoteEnabled() || id < 0) return { ok: true }
    try
    {
      await updateFinanceGoalRow(next)
      return { ok: true }
    }
    catch (e)
    {
      set({ financeGoals: before })
      return { ok: false, error: friendlyError(e, 'Não consegui salvar a meta') }
    }
  },

  settleFixa: async (fixaId, isGuest, paidKeyOverride) =>
  {
    const fixa = get().contasFixas.find((f) => f.id === fixaId)
    if (!fixa) return { ok: false, error: 'Conta fixa não encontrada' }
    const today = localTodayIso()
    const key = paidKeyOverride || monthPaidKey('fixa', fixa.id, today)
    if (useDuePaidStore.getState().isPaid(key)) return { ok: true }
    const categoria = (fixa.categoria as FinanceCategory) || 'habitacao'
    if (useLocal(isGuest))
    {
      set({ finance: [{ id: localId(), titulo: fixa.nome, valor: fixa.valor, categoria, data: today, tipo: 'despesa', formaPagamento: 'debito', fixaId: String(fixa.id) }, ...get().finance] })
      void writeOffline(get())
    }
    else
    {
      try
      {
        const saved = await addDespesa({
          titulo: fixa.nome,
          valor: fixa.valor,
          categoria,
          data: today,
          tipo: 'despesa',
          formaPagamento: 'debito',
          fixaId: fixa.id,
        })
        set({ finance: [{ ...saved, fixaId: String(fixa.id) }, ...get().finance] })
      }
      catch (e)
      {
        return { ok: false, error: friendlyError(e, 'Não consegui lançar o pagamento') }
      }
    }
    useDuePaidStore.getState().setPaid(key, true, { titulo: fixa.nome, valor: fixa.valor })
    useActivityStore.getState().markAction('finance')
    return { ok: true }
  },

  toggleBillPaid: async (bill, isGuest) =>
  {
    const today = localTodayIso()
    const duePaid = useDuePaidStore.getState()
    const wasPaid = bill.kind === 'apagar'
      ? (get().contasAPagar.find((b) => b.id === Number(bill.sourceId))?.status === 'paga' || duePaid.isPaid(bill.key))
      : bill.kind === 'cartao'
        ? (duePaid.isPaid(bill.key) || duePaid.isPaid(invoicePaidKey(String(bill.sourceId), bill.dueIso.slice(0, 7))))
        : duePaid.isPaid(bill.key)

    hapticLight()

    if (!wasPaid)
    {
      if (bill.kind === 'apagar')
      {
        const conta = get().contasAPagar.find((b) => b.id === Number(bill.sourceId))
        const titulo = conta?.titulo ?? bill.titulo
        const valor = conta?.valor ?? bill.valor
        await get().markContaAPagar(Number(bill.sourceId), true, isGuest)
        duePaid.setPaid(bill.key, true, { titulo, valor })
        const jaLancada = findBillPaymentTxId(get().finance, {
          kind: 'apagar',
          sourceId: bill.sourceId,
          titulo,
          valor,
          dueIso: bill.dueIso,
        })
        if (!jaLancada)
        {
          await get().addExpenseFromText(`${titulo} ${valor.toFixed(2).replace('.', ',')}`, isGuest, {
            lido: { titulo, valor },
            data: today,
            tipo: 'despesa',
            categoria: 'outros',
            formaPagamento: 'debito',
          })
        }
        return { ok: true, paid: true }
      }
      if (bill.kind === 'fixa')
      {
        const res = await get().settleFixa(Number(bill.sourceId), isGuest, bill.key)
        return { ok: res.ok, paid: res.ok, error: res.error }
      }
      if (bill.kind === 'cartao')
      {
        const res = await get().payCardInvoice(String(bill.sourceId), isGuest)
        if (res.ok) duePaid.setPaid(bill.key, true, { titulo: bill.titulo, valor: bill.valor })
        return { ok: res.ok, paid: res.ok, error: res.error }
      }
      duePaid.setPaid(bill.key, true, { titulo: bill.titulo, valor: bill.valor })
      return { ok: true, paid: true }
    }

    // Desmarcar como paga: reverte o status e estorna o lançamento correspondente no saldo/extrato
    const txId = findBillPaymentTxId(get().finance, bill)
    if (txId)
    {
      await get().removeFinanceTx(txId, isGuest)
    }
    if (bill.kind === 'apagar')
    {
      await get().markContaAPagar(Number(bill.sourceId), false, isGuest)
      duePaid.setPaid(bill.key, false)
      return { ok: true, paid: false }
    }
    if (bill.kind === 'fixa')
    {
      duePaid.setPaid(bill.key, false)
      const altKey = monthPaidKey('fixa', Number(bill.sourceId), today)
      if (altKey !== bill.key) duePaid.setPaid(altKey, false)
      return { ok: true, paid: false }
    }
    if (bill.kind === 'cartao')
    {
      duePaid.setPaid(bill.key, false)
      duePaid.setPaid(invoicePaidKey(String(bill.sourceId), bill.dueIso.slice(0, 7)), false)
      duePaid.setPaid(invoicePaidKey(String(bill.sourceId), today.slice(0, 7)), false)
      if (bill.valor > 0)
      {
        get().updateFinanceCard(String(bill.sourceId), { faturaAberta: bill.valor })
      }
      return { ok: true, paid: false }
    }
    duePaid.setPaid(bill.key, false)
    return { ok: true, paid: false }
  },

  settleBill: async (bill, isGuest) =>
  {
    const dueIso = bill.dueIso || localTodayIso()
    const normalized: DayDueBill = {
      key: bill.key,
      kind: (bill.kind === 'fixa' || bill.kind === 'apagar' || bill.kind === 'cartao') ? bill.kind : 'apagar',
      sourceId: bill.sourceId,
      titulo: bill.titulo || 'Conta',
      valor: bill.valor ?? 0,
      detalhe: '',
      dueIso,
      daysLeft: 0,
      locked: false,
    }
    await get().toggleBillPaid(normalized, isGuest)
  },

  removeFinanceGoal: async (id) =>
  {
    const before = get().financeGoals
    set({ financeGoals: before.filter((g) => g.id !== id) })
    if (!remoteEnabled() || id < 0) return { ok: true }
    try
    {
      await deleteFinanceGoal(id)
      return { ok: true }
    }
    catch (e)
    {
      set({ financeGoals: before })
      return { ok: false, error: friendlyError(e, 'Não consegui apagar a meta') }
    }
  },

  addContaFixa: async (input) =>
  {
    const nome = input.nome.trim()
    if (!nome || !(input.valor > 0))
    {
      return { ok: false, error: 'Informe nome e valor da conta fixa' }
    }
    const dia = input.diaVencimento ?? new Date().getDate()
    if (useLocal(input.isGuest))
    {
      const fixa: ContaFixa = {
        id: Date.now(),
        nome,
        valor: input.valor,
        diaVencimento: dia,
        categoria: input.categoria || 'outros',
        ativa: true,
      }
      set({ contasFixas: [...get().contasFixas, fixa] })
      return { ok: true, id: fixa.id }
    }
    try
    {
      const saved = await insertContaFixa({
        nome,
        valor: input.valor,
        diaVencimento: dia,
        categoria: input.categoria,
      })
      set({ contasFixas: [...get().contasFixas, saved] })
      return { ok: true, id: saved.id }
    }
    catch (e)
    {
      return { ok: false, error: friendlyError(e, 'Erro ao salvar fixa') }
    }
  },

  patchContaFixa: async (id, patch, isGuest) =>
  {
    const current = get().contasFixas.find((c) => c.id === id)
    if (!current) return { ok: false, error: 'Conta fixa não encontrada' }
    const next: ContaFixa = { ...current, ...patch }
    set({
      contasFixas: get().contasFixas.map((c) => (c.id === id ? next : c)),
    })
    if (useLocal(isGuest)) return { ok: true }
    try
    {
      await updateContaFixa(id, {
        nome: next.nome,
        valor: next.valor,
        diaVencimento: next.diaVencimento,
        categoria: next.categoria,
        ativa: next.ativa,
      })
      return { ok: true }
    }
    catch (e)
    {
      return { ok: false, error: friendlyError(e, 'Erro ao atualizar fixa') }
    }
  },

  removeContaFixa: async (id, isGuest) =>
  {
    const before = get().contasFixas
    set({ contasFixas: before.filter((c) => c.id !== id) })
    if (useLocal(isGuest))
    {
      await writeOffline(get())
      return { ok: true }
    }
    try
    {
      await deleteContaFixa(id)
      return { ok: true }
    }
    catch (e)
    {
      set({ contasFixas: before })
      return { ok: false, error: friendlyError(e, 'Não consegui apagar a conta fixa') }
    }
  },

  removeContaAPagar: async (id, isGuest) =>
  {
    const before = get().contasAPagar
    set({ contasAPagar: before.filter((b) => b.id !== id) })
    if (useLocal(isGuest))
    {
      await writeOffline(get())
      return { ok: true }
    }
    try
    {
      await deleteContaAPagar(id)
      return { ok: true }
    }
    catch (e)
    {
      set({ contasAPagar: before })
      return { ok: false, error: friendlyError(e, 'Não consegui apagar a conta') }
    }
  },

  markContaAPagar: async (id, paga, isGuest) =>
  {
    hapticLight()
    set({
      contasAPagar: get().contasAPagar.map((b) =>
        b.id === id ? { ...b, status: paga ? 'paga' : 'aberta' } : b,
      ),
    })
    if (paga) useActivityStore.getState().markAction('finance')
    if (useLocal(isGuest)) return
    try
    {
      await updateContaAPagarStatus(id, paga)
    }
    catch
    {
      /* tabela pode não existir; estado local permanece */
    }
  },

  addCardSpend: async (cardId, valor, titulo, isGuest, opts) =>
  {
    const card = get().financeCards.find((c) => c.id === cardId)
    const label = titulo.trim() || 'Compra'
    const tagged = card ? `[${card.nome}] ${label}` : label
    const data = opts?.data || localTodayIso()
    const categoria = opts?.categoria ?? 'compras'
    const somarFatura = opts?.somarFatura !== false
    if (somarFatura)
    {
      const nextCards = get().financeCards.map((c) =>
      {
        if (c.id !== cardId) return c
        return { ...c, faturaAberta: (c.faturaAberta ?? 0) + valor }
      })
      set({ financeCards: nextCards })
    }
    if (useLocal(isGuest))
    {
      const tx: FinanceTx = {
        id: `card-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        titulo: tagged,
        valor,
        categoria,
        data,
        tipo: 'despesa',
        cardId,
        formaPagamento: 'cartao',
        folderId: opts?.folderId,
        grupoParcela: opts?.grupoParcela,
      }
      set({ finance: [tx, ...get().finance] })
      useGamificationStore.getState().logEvent('xp', 'Gasto no cartão', tagged)
      return { ok: true }
    }
    const res = await get().addExpenseFromText(`${tagged} ${valor}`, isGuest, {
      categoria,
      data,
      formaPagamento: 'cartao',
      cardId,
      folderId: opts?.folderId,
      grupoParcela: opts?.grupoParcela,
    })
    if (res.ok)
    {
      const first = get().finance[0]
      if (first && !first.cardId)
      {
        set({
          finance: get().finance.map((t, i) =>
            i === 0 ? { ...t, cardId, titulo: tagged, formaPagamento: 'cartao' } : t,
          ),
        })
      }
    }
    return res
  },

  payCardInvoice: async (cardId, isGuest, opts) =>
  {
    const card = get().financeCards.find((c) => c.id === cardId)
    if (!card) return { ok: false, error: 'Cartão não encontrado' }
    const dataPaga = opts?.data && /^\d{4}-\d{2}-\d{2}$/.test(opts.data) ? opts.data : localTodayIso()
    const ym = dataPaga.slice(0, 7)
    const key = invoicePaidKey(cardId, ym)
    if (useDuePaidStore.getState().isPaid(key))
    {
      return { ok: false, error: 'Fatura deste mês já foi paga' }
    }
    const fromCard = card.faturaAberta ?? 0
    const fromTxs = get().finance
      .filter((t) => t.tipo === 'despesa' && t.cardId === cardId && String(t.data).startsWith(ym))
      .reduce((a, t) => a + t.valor, 0)
    const aberto = opts?.valor != null && opts.valor > 0 ? opts.valor : fromCard > 0 ? fromCard : fromTxs
    if (!(aberto > 0))
    {
      return { ok: false, error: 'Nada a pagar nesta fatura' }
    }
    const res = await get().addExpenseFromText(
      `Fatura ${card.nome} ${aberto}`,
      isGuest,
      {
        lido: { titulo: `Fatura ${card.nome}`, valor: aberto },
        categoria: 'outros',
        formaPagamento: 'debito',
        data: dataPaga,
      },
    )
    if (!res.ok) return res
    // pagou só parte (valor dito menor que a fatura aberta): o resto continua aberto
    get().updateFinanceCard(cardId, { faturaAberta: fromCard > aberto ? Math.round((fromCard - aberto) * 100) / 100 : 0 })
    useDuePaidStore.getState().setPaid(key, true)
    return { ok: true }
  },

  patchTaskNotes: (taskId, notes) =>
  {
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    set({
      tasks: get().tasks.map((t) =>
        t.id === taskId ? { ...t, anotacao: notes } : t,
      ),
    })
    if (notes.trim())
    {
      useActivityStore.getState().markAction('note')
    }
    if (taskId.startsWith('local-') || !supabaseConfigured) return
    void patchTarefa(taskId, { notas_locais: notes || null })
  },

  patchTask: async (taskId, patch, isGuest) =>
  {
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    const next: MobileTask = { ...current, ...patch }
    set({
      tasks: get().tasks.map((t) => (t.id === taskId ? next : t)),
    })
    if (next.status === 'done' && current.status !== 'done')
    {
      void useTaskHabitsStore.getState().recordCompleted(current)
      rewardTaskDone(current.titulo)
    }
    if (useLocal(isGuest) || taskId.startsWith('local-')) return

    await syncOrQueue('task', taskId, () => pushTarefaState(next, next.status !== current.status))
  },

  removeTask: async (taskId, isGuest) =>
  {
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    // Feitas fica no histórico — só tira da lista o que ainda está aberto
    if (current.status === 'done') return
    set({ tasks: get().tasks.filter((t) => t.id !== taskId) })
    void cancelTaskReminder(taskId).catch(() => undefined)
    if (useLocal(isGuest)) return
    // criada offline e apagada antes de subir: nada a enviar
    if (taskId.startsWith('local-')) return void dropPending('task', taskId)
    try
    {
      await syncOrQueue('task-archive', taskId, () => archiveTarefa(taskId))
    }
    catch
    {
      set({ tasks: [current, ...get().tasks] })
    }
  },

  addChecklistItem: async (taskId, texto, isGuest) =>
  {
    const label = texto.trim()
    if (!label) return
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    const localItem = { id: `c-${Date.now()}`, texto: label, feito: false }
    const next = comPassos(current, [...current.checklist, localItem])
    segurarPassos(taskId, 20000)
    set({
      tasks: get().tasks.map((t) => (t.id === taskId ? { ...t, ...next } : t)),
    })
    if (useLocal(isGuest) || taskId.startsWith('local-')) return
    await subirPasso(taskId, localItem, current.status)
  },

  removeChecklistItem: async (taskId, subId, isGuest) =>
  {
    const current = get().tasks.find((t) => t.id === taskId)
    if (!current) return
    const next = comPassos(current, current.checklist.filter((c) => c.id !== subId))
    segurarPassos(taskId, 20000)
    set({
      tasks: get().tasks.map((t) => (t.id === taskId ? { ...t, ...next } : t)),
    })
    celebrarSeConcluiu(current, next.status)
    // item que ainda não chegou ao banco (id local) só sai da lista
    if (useLocal(isGuest) || taskId.startsWith('local-') || subId.startsWith('c-')) return
    try
    {
      await deleteSubtarefa(taskId, subId)
      if (next.status !== current.status) await persistTaskStatus(taskId, next.status)
      segurarPassos(taskId, 1500)
    }
    catch
    {
      segurarPassos(taskId, 20000)
    }
  },

  addMedicamento: async (nome, horario, isGuest) =>
  {
    if (useLocal(isGuest))
    {
      const id = Date.now()
      set({
        medicamentos: [
          ...get().medicamentos,
          { id, nome, horario, tomado: false },
        ],
      })
      return { id }
    }
    try
    {
      const saved = await insertMedicamento(nome, horario)
      set({ medicamentos: [...get().medicamentos, saved] })
      return { id: saved.id }
    }
    catch (e)
    {
      return { error: friendlyError(e, 'Falha ao salvar') }
    }
  },

  removeMedicamento: async (id, isGuest) =>
  {
    set({ medicamentos: get().medicamentos.filter((m) => m.id !== id) })
    if (useLocal(isGuest)) return
    try
    {
      await deleteMedicamento(id)
    }
    catch
    {
      /* local já atualizado */
    }
  },

  setHabitGoal: async (tipo, meta, isGuest) =>
  {
    const value = tipo === 'sono' ? Math.min(14, Math.max(4, meta)) : Math.min(400, Math.max(10, Math.round(meta)))
    const prefs = usePrefsStore.getState()
    await prefs.patch({ habit_goals: { ...(prefs.prefs.habit_goals ?? {}), [tipo]: value } })
    const habits = tipo === 'sono' ? ensureSonoHabit(get().habits) : get().habits
    const habit = findHabit(habits, tipo)
    set({ habits: habits.map((h) => (habit && h.id === habit.id ? { ...h, metaDiaria: value } : h)) })
    if (habit && !useLocal(isGuest) && !isLocalHabitId(habit.id))
    {
      await patchHabitoAgua(habit.id, { metaDiaria: value }).catch(() => null)
    }
    await writeOffline(get())
  },

  setCurrentBalance: async (saldoAtual, isGuest) =>
  {
    // o saldo informado vale a partir de hoje; daqui em diante só os lançamentos novos mexem nele
    const cash = ancorarSaldo(saldoAtual, get().finance)
    const before = get().cashAccount
    set({ cashAccount: cash })
    if (useLocal(isGuest))
    {
      await writeOffline(get())
      return { ok: true }
    }
    try
    {
      await upsertCashAccount(cash)
      return { ok: true }
    }
    catch (e)
    {
      set({ cashAccount: before })
      return { ok: false, error: friendlyError(e, 'Não consegui salvar o saldo') }
    }
  },

  startGuestOwnData: async () =>
  {
    const today = localTodayIso()
    const habits = ensureSonoHabit(demoHabits()).map((h) => ({
      ...h,
      progressoAtual: 0,
      config: { ...(h.config ?? {}), ultima_data: today, registros_ml: [] },
    }))
    // exemplo de humor: só 1 a cada 3 tem a nota de demo, então compara com a semente inteira
    const demo = demoHumor()
    const isDemo = (h: HumorRegistro) => isDemoHumorRow(h) || demo.some((d) => d.id === h.id && d.data === h.data)
    set({
      humor: get().humor.filter((h) => !isDemo(h)),
      tasks: [],
      finance: [],
      habits: applyHabitGoals(habits),
      medicamentos: [],
      cashAccount: emptyCashAccount(),
      financeCards: emptyFinanceCards(),
      contasFixas: [],
      contasAPagar: [],
      financeGoals: [],
      guestOwnData: true,
      source: 'demo',
    })
    await writeOffline(get())
  },
}))

// Convidado com dados próprios: qualquer mudança vai para o aparelho (remédios,
// cartões e contas não tinham onde ficar). Espera um instante para juntar mudanças.
let offlineTimer: ReturnType<typeof setTimeout> | null = null
useDataStore.subscribe((state, prev) =>
{
  if (!state.guestOwnData || state === prev) return
  if (offlineTimer) clearTimeout(offlineTimer)
  offlineTimer = setTimeout(() =>
  {
    offlineTimer = null
    void writeOffline(useDataStore.getState())
  }, 400)
})

// fila offline: como reenviar tarefas quando a rede volta
registerSyncExecutor('task', async (id) =>
{
  const t = useDataStore.getState().tasks.find((x) => x.id === id)
  if (!t) return
  if (!id.startsWith('local-')) return pushTarefaState(t)
  const saved = await createTarefa(t.titulo, t.anotacao, {
    dataVencimento: t.dataVencimento,
    horaMinutos: t.horaMinutos,
    estimativaMinutos: t.estimativaMinutos,
    prioridade: t.prioridade,
    status: t.status,
  })
  const checklist: MobileTask['checklist'] = []
  for (const c of t.checklist) checklist.push(await insertSubtarefa(saved.id, c.texto))
  renamePending(id, saved.id)
  useDataStore.setState((s) => ({
    tasks: s.tasks.map((x) => (x.id === id ? { ...x, id: saved.id, checklist: checklist.length ? checklist : x.checklist } : x)),
  }))
})
registerSyncExecutor('task-archive', archiveTarefa)
