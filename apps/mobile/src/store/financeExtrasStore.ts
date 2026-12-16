import { create } from 'zustand'
import {
  type AnnualProvision,
  type BankAccount,
  type BankAccountType,
  type FinanceTx,
  type FinanceTxSplit,
} from '@simply-life/shared'
import { readLocalJson, writeLocalJson } from '../lib/localJsonStore'

const KEY = 'simply-life-finance-extras-v1'

export type FinanceExtrasPersisted = {
  accounts: BankAccount[]
  txAccountMap: Record<string, string>
  txTransferPairMap: Record<string, string>
  splits: Record<string, FinanceTxSplit>
  categoryLimits: Record<string, number>
  annualProvisions: AnnualProvision[]
}

const EMPTY: FinanceExtrasPersisted = {
  accounts: [],
  txAccountMap: {},
  txTransferPairMap: {},
  splits: {},
  categoryLimits: {},
  annualProvisions: [],
}

function normalize(raw: unknown): FinanceExtrasPersisted
{
  if (!raw || typeof raw !== 'object') return EMPTY
  const row = raw as Partial<FinanceExtrasPersisted>
  return {
    accounts: Array.isArray(row.accounts) ? row.accounts : [],
    txAccountMap: row.txAccountMap && typeof row.txAccountMap === 'object' ? row.txAccountMap : {},
    txTransferPairMap: row.txTransferPairMap && typeof row.txTransferPairMap === 'object' ? row.txTransferPairMap : {},
    splits: row.splits && typeof row.splits === 'object' ? row.splits : {},
    categoryLimits: row.categoryLimits && typeof row.categoryLimits === 'object' ? row.categoryLimits : {},
    annualProvisions: Array.isArray(row.annualProvisions) ? row.annualProvisions : [],
  }
}

export function applyFinanceExtras(
  txs: FinanceTx[],
  state: Pick<FinanceExtrasPersisted, 'txAccountMap' | 'txTransferPairMap' | 'splits'>,
): FinanceTx[]
{
  return txs.map((tx) =>
  {
    const accountId = tx.accountId ?? state.txAccountMap[tx.id]
    const transferPairId = tx.transferPairId ?? state.txTransferPairMap[tx.id]
    const divisao = tx.divisao ?? state.splits[tx.id]
    if (accountId === tx.accountId && transferPairId === tx.transferPairId && divisao === tx.divisao) return tx
    return { ...tx, accountId, transferPairId, divisao }
  })
}

type State = FinanceExtrasPersisted & {
  hydrated: boolean
  hydrate: () => Promise<void>
  addAccount: (input: { nome: string; tipo: BankAccountType; saldoInicial: number }) => BankAccount
  updateAccountSaldo: (id: string, saldoInicial: number) => void
  removeAccount: (id: string) => void
  bindTxExtras: (txId: string, extras: { accountId?: string; transferPairId?: string; divisao?: FinanceTxSplit }) => void
  markSplitsSettled: (txIds: string[]) => void
  setCategoryLimit: (categoria: string, teto: number | null) => void
  addAnnualProvision: (input: { titulo: string; valorAnual: number; mesVencimento: number }) => void
  removeAnnualProvision: (id: string) => void
}

function persist(get: () => State, patch: Partial<FinanceExtrasPersisted>): void
{
  const cur = get()
  const next = normalize({
    accounts: patch.accounts ?? cur.accounts,
    txAccountMap: patch.txAccountMap ?? cur.txAccountMap,
    txTransferPairMap: patch.txTransferPairMap ?? cur.txTransferPairMap,
    splits: patch.splits ?? cur.splits,
    categoryLimits: patch.categoryLimits ?? cur.categoryLimits,
    annualProvisions: patch.annualProvisions ?? cur.annualProvisions,
  })
  useFinanceExtrasStore.setState(next)
  void writeLocalJson(KEY, next)
}

export const useFinanceExtrasStore = create<State>((set, get) => ({
  ...EMPTY,
  hydrated: false,

  hydrate: async () =>
  {
    if (get().hydrated) return
    const saved = await readLocalJson<unknown>(KEY)
    set({ ...normalize(saved), hydrated: true })
  },

  addAccount: (input) =>
  {
    const acc: BankAccount = {
      id: `acc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      nome: input.nome.trim() || 'Conta',
      tipo: input.tipo,
      saldoInicial: Math.round((Number(input.saldoInicial) || 0) * 100) / 100,
    }
    persist(get, { accounts: [...get().accounts, acc] })
    return acc
  },

  updateAccountSaldo: (id, saldoInicial) =>
  {
    persist(get, {
      accounts: get().accounts.map((a) => (a.id === id ? { ...a, saldoInicial } : a)),
    })
  },

  removeAccount: (id) =>
  {
    persist(get, {
      accounts: get().accounts.filter((a) => a.id !== id),
    })
  },

  bindTxExtras: (txId, extras) =>
  {
    const txAccountMap = extras.accountId
      ? { ...get().txAccountMap, [txId]: extras.accountId }
      : get().txAccountMap
    const txTransferPairMap = extras.transferPairId
      ? { ...get().txTransferPairMap, [txId]: extras.transferPairId }
      : get().txTransferPairMap
    const splits = extras.divisao
      ? { ...get().splits, [txId]: extras.divisao }
      : get().splits
    persist(get, { txAccountMap, txTransferPairMap, splits })
  },

  markSplitsSettled: (txIds) =>
  {
    const next = { ...get().splits }
    for (const id of txIds)
    {
      if (next[id]) next[id] = { ...next[id]!, quitado: true }
    }
    persist(get, { splits: next })
  },

  setCategoryLimit: (categoria, teto) =>
  {
    const next = { ...get().categoryLimits }
    if (teto == null || !(teto > 0)) delete next[categoria]
    else next[categoria] = Math.round(teto * 100) / 100
    persist(get, { categoryLimits: next })
  },

  addAnnualProvision: (input) =>
  {
    const item: AnnualProvision = {
      id: `prov-${Date.now().toString(36)}`,
      titulo: input.titulo.trim() || 'Despesa anual',
      valorAnual: Math.round(Math.max(0, Number(input.valorAnual) || 0) * 100) / 100,
      mesVencimento: Math.min(12, Math.max(1, Math.round(input.mesVencimento || 1))),
    }
    persist(get, { annualProvisions: [...get().annualProvisions, item] })
  },

  removeAnnualProvision: (id) =>
  {
    persist(get, {
      annualProvisions: get().annualProvisions.filter((p) => p.id !== id),
    })
  },
}))
