import { create } from 'zustand'
import {
  DEFAULT_PLAYABLE_ROUTINES,
  localTodayIso,
  nextSignalIntensity,
  type CycleEntry,
  type HealthSignalId,
  type Medicamento,
  type MedicamentoDoseLog,
  type MedRegime,
  type PlayableRoutine,
  type SignalsByDay,
} from '@simply-life/shared'
import { readLocalJson, writeLocalJson } from '../lib/localJsonStore'

const KEY = 'simply-life-health-extras-v1'

export type MedExtraMeta = {
  regime?: MedRegime
  estoqueAtual?: number | null
  unidadesPorDose?: number
  custoCaixa?: number | null
  alertaDias?: number
}

type Persisted = {
  medMeta: Record<number, MedExtraMeta>
  medLogsByDay: Record<string, MedicamentoDoseLog[]>
  signalsByDay: SignalsByDay
  cycleEnabled: boolean
  cycleEntries: CycleEntry[]
  playableRoutines: PlayableRoutine[]
}

const EMPTY: Persisted = {
  medMeta: {},
  medLogsByDay: {},
  signalsByDay: {},
  cycleEnabled: false,
  cycleEntries: [],
  playableRoutines: DEFAULT_PLAYABLE_ROUTINES,
}

function nowMinutes(): number
{
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

function normalize(raw: unknown): Persisted
{
  if (!raw || typeof raw !== 'object') return EMPTY
  const row = raw as Partial<Persisted>
  return {
    medMeta: row.medMeta && typeof row.medMeta === 'object' ? row.medMeta : {},
    medLogsByDay: row.medLogsByDay && typeof row.medLogsByDay === 'object' ? row.medLogsByDay : {},
    signalsByDay: row.signalsByDay && typeof row.signalsByDay === 'object' ? row.signalsByDay : {},
    cycleEnabled: row.cycleEnabled === true,
    cycleEntries: Array.isArray(row.cycleEntries) ? row.cycleEntries : [],
    playableRoutines: Array.isArray(row.playableRoutines) && row.playableRoutines.length > 0
      ? row.playableRoutines
      : DEFAULT_PLAYABLE_ROUTINES,
  }
}

export function mergeMedicamentosExtras(
  meds: Medicamento[],
  medMeta: Record<number, MedExtraMeta>,
): Medicamento[]
{
  return meds.map((m) =>
  {
    const extra = medMeta[m.id]
    if (!extra) return m
    return { ...m, ...extra }
  })
}

type State = Persisted & {
  hydrated: boolean
  hydrate: () => Promise<void>
  setMedMeta: (medId: number, patch: MedExtraMeta) => void
  setMedDayStatus: (
    medId: number,
    status: 'tomado' | 'pulado' | 'pendente',
    tomadoEmMinutos?: number | null,
    dayIso?: string,
  ) => void
  logSosDose: (medId: number, tomadoEmMinutos?: number | null, dayIso?: string) => void
  toggleSignal: (signalId: HealthSignalId, dayIso?: string) => void
  setCycleEnabled: (enabled: boolean) => void
  startCycle: (dayIso?: string) => void
  endCycle: (dayIso?: string) => void
  removeCycleEntry: (inicio: string) => void
  savePlayableRoutine: (routine: PlayableRoutine) => void
}

function persist(get: () => State, patch: Partial<Persisted>): void
{
  const cur = get()
  const next = normalize({
    medMeta: patch.medMeta ?? cur.medMeta,
    medLogsByDay: patch.medLogsByDay ?? cur.medLogsByDay,
    signalsByDay: patch.signalsByDay ?? cur.signalsByDay,
    cycleEnabled: patch.cycleEnabled ?? cur.cycleEnabled,
    cycleEntries: patch.cycleEntries ?? cur.cycleEntries,
    playableRoutines: patch.playableRoutines ?? cur.playableRoutines,
  })
  useHealthExtrasStore.setState(next)
  void writeLocalJson(KEY, next)
}

export const useHealthExtrasStore = create<State>((set, get) => ({
  ...EMPTY,
  hydrated: false,

  hydrate: async () =>
  {
    if (get().hydrated) return
    const saved = await readLocalJson<unknown>(KEY)
    set({ ...normalize(saved), hydrated: true })
  },

  setMedMeta: (medId, patch) =>
  {
    const prev = get().medMeta[medId] ?? {}
    persist(get, {
      medMeta: {
        ...get().medMeta,
        [medId]: { ...prev, ...patch },
      },
    })
  },

  setMedDayStatus: (medId, status, tomadoEmMinutos, dayIso = localTodayIso()) =>
  {
    const day = dayIso.slice(0, 10)
    const dayList = get().medLogsByDay[day] ?? []
    const existing = dayList.find((l) => l.medId === medId)
    const prevStatus = existing?.status ?? 'pendente'

    const filtered = dayList.filter((l) => l.medId !== medId)
    const nextDayList = status === 'pendente'
      ? filtered
      : [
          ...filtered,
          {
            medId,
            data: day,
            status,
            tomadoEmMinutos: status === 'tomado' ? (tomadoEmMinutos ?? nowMinutes()) : null,
          },
        ]

    let nextMeta = get().medMeta
    const meta = nextMeta[medId]
    if (meta && meta.estoqueAtual != null)
    {
      const dose = Math.max(1, Number(meta.unidadesPorDose) || 1)
      let estoque = meta.estoqueAtual
      if (prevStatus !== 'tomado' && status === 'tomado') estoque = Math.max(0, estoque - dose)
      else if (prevStatus === 'tomado' && status !== 'tomado') estoque = estoque + dose
      if (estoque !== meta.estoqueAtual)
      {
        nextMeta = { ...nextMeta, [medId]: { ...meta, estoqueAtual: estoque } }
      }
    }

    persist(get, {
      medMeta: nextMeta,
      medLogsByDay: { ...get().medLogsByDay, [day]: nextDayList },
    })
  },

  logSosDose: (medId, tomadoEmMinutos, dayIso = localTodayIso()) =>
  {
    const day = dayIso.slice(0, 10)
    const dayList = get().medLogsByDay[day] ?? []
    const entry: MedicamentoDoseLog = {
      medId,
      data: day,
      status: 'tomado',
      tomadoEmMinutos: tomadoEmMinutos ?? nowMinutes(),
    }
    let nextMeta = get().medMeta
    const meta = nextMeta[medId]
    if (meta && meta.estoqueAtual != null)
    {
      const dose = Math.max(1, Number(meta.unidadesPorDose) || 1)
      nextMeta = { ...nextMeta, [medId]: { ...meta, estoqueAtual: Math.max(0, meta.estoqueAtual - dose) } }
    }
    persist(get, {
      medMeta: nextMeta,
      medLogsByDay: { ...get().medLogsByDay, [day]: [...dayList, entry] },
    })
  },

  toggleSignal: (signalId, dayIso = localTodayIso()) =>
  {
    const day = dayIso.slice(0, 10)
    const curDay = { ...(get().signalsByDay[day] ?? {}) }
    const next = nextSignalIntensity(curDay[signalId])
    if (next == null) delete curDay[signalId]
    else curDay[signalId] = next
    persist(get, {
      signalsByDay: { ...get().signalsByDay, [day]: curDay },
    })
  },

  setCycleEnabled: (enabled) => persist(get, { cycleEnabled: enabled }),

  startCycle: (dayIso = localTodayIso()) =>
  {
    const day = dayIso.slice(0, 10)
    const existing = get().cycleEntries.filter((e) => e.inicio !== day)
    persist(get, {
      cycleEnabled: true,
      cycleEntries: [...existing, { inicio: day, fim: null }].sort((a, b) => a.inicio.localeCompare(b.inicio)),
    })
  },

  endCycle: (dayIso = localTodayIso()) =>
  {
    const day = dayIso.slice(0, 10)
    const sorted = [...get().cycleEntries].sort((a, b) => a.inicio.localeCompare(b.inicio))
    if (sorted.length === 0) return
    const last = sorted[sorted.length - 1]!
    if (day < last.inicio) return
    sorted[sorted.length - 1] = { ...last, fim: day }
    persist(get, { cycleEntries: sorted })
  },

  removeCycleEntry: (inicio) =>
  {
    persist(get, {
      cycleEntries: get().cycleEntries.filter((e) => e.inicio !== inicio),
    })
  },

  savePlayableRoutine: (routine) =>
  {
    const list = get().playableRoutines
    const exists = list.some((r) => r.id === routine.id)
    persist(get, {
      playableRoutines: exists
        ? list.map((r) => (r.id === routine.id ? routine : r))
        : [...list, routine],
    })
  },
}))
