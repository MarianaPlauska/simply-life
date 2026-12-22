import { create } from 'zustand'
import {
  addDaysIso,
  expandBlocos,
  habitosComoBlocos,
  minutesToLabel,
  rotinaDaSugestao,
  todayIso,
  type Bloco,
  type BlocoMarca,
  type BlocoStatus,
  type CalendarEvent,
  type RotinaSugestao,
  type RoutineHabit,
} from '@simply-life/shared'
import { readPersisted, writePersisted } from '../lib/persistStorage'
import { archiveBloco, fetchBlocos, upsertBloco, upsertMarca } from '../lib/sync/blocos'
import { scheduleBlocoReminders, type BlocoReminder } from '../lib/pushNotifications'
import { friendlyError } from '../lib/friendlyError'
import { registerSyncExecutor, syncOrQueue, type PendingKind } from '../lib/offlineQueue'
import { useAuthStore } from './authStore'
import { usePrefsStore } from './prefsStore'
import { readPhoneCalendarEvents } from '../lib/phoneCalendar'

const KEY = 'simply-life-mundo-v1'

type State = {
  blocos: Bloco[]
  marcas: BlocoMarca[]
  loaded: boolean
  error: string | null
  hydrate: () => Promise<void>
  save: (b: Bloco) => Promise<void>
  remove: (id: string) => Promise<void>
  mark: (blocoId: string, dia: string, patch: { status?: BlocoStatus | null; horaMinutos?: number | null }) => Promise<void>
  clearError: () => void
  adoptRotina: (s: RotinaSugestao) => Promise<void>
  dismissRotina: (chave: string) => Promise<void>
  /** hábitos da Rotina antiga viram blocos que repetem; devolve quantos */
  importarRotina: (habitos: RoutineHabit[]) => Promise<number>
  /** o + central da barra pede um bloco novo quando o Meu Mundo está aberto */
  novoBlocoPedido: number
  pedirNovoBloco: () => void
  /** agenda do celular (só app instalado), próximos 14 dias */
  phoneEvents: CalendarEvent[]
  phoneLinked: boolean
  loadPhoneEvents: (ask?: boolean) => Promise<void>
}

export function newBlocoId(): string
{
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto
  if (c?.randomUUID) return c.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) =>
  {
    const n = Math.floor(Math.random() * 16)
    return (ch === 'x' ? n : (n & 0x3) | 0x8).toString(16)
  })
}

function isGuest(): boolean
{
  return useAuthStore.getState().isGuest
}

function reminders(blocos: Bloco[], marcas: BlocoMarca[]): BlocoReminder[]
{
  const from = todayIso()
  const out: BlocoReminder[] = []
  for (const o of expandBlocos(blocos, marcas, from, addDaysIso(from, 6)))
  {
    if (o.inicio == null || o.status) continue
    const [y, m, d] = o.dia.split('-').map(Number)
    const start = new Date(y, m - 1, d, 0, o.inicio)
    const url = `/kanban?hub=mundo&dia=${o.dia}`
    if (o.bloco.avisoMinutos != null)
    {
      out.push({
        key: `${o.bloco.id}-${o.dia}-a`,
        at: new Date(start.getTime() - o.bloco.avisoMinutos * 60000),
        title: o.bloco.avisoMinutos === 0 ? `${o.bloco.titulo} começa agora` : `${o.bloco.titulo} em ${o.bloco.avisoMinutos} min`,
        body: o.bloco.avisoMinutos === 0
          ? `Até ${minutesToLabel((o.fim ?? o.inicio) % 1440)}. Se agora não der, dá para encaixar depois.`
          : `Das ${minutesToLabel(o.inicio)} às ${minutesToLabel((o.fim ?? o.inicio) % 1440)}. Dá tempo de fechar o que está fazendo.`,
        url,
      })
    }
    if (o.bloco.avisoFim && o.fim != null)
    {
      out.push({
        key: `${o.bloco.id}-${o.dia}-f`,
        at: new Date(start.getTime() + o.bloco.duracaoMinutos * 60000),
        title: `E aí, deu para fazer ${o.bloco.titulo}?`,
        body: 'Toque para marcar. Se não deu, tudo bem, a gente encaixa de novo.',
        url,
      })
    }
  }
  return out
}

export const useMeuMundoStore = create<State>((set, get) =>
{
  const persist = async () =>
  {
    const { blocos, marcas } = get()
    await writePersisted(KEY, JSON.stringify({ blocos, marcas })).catch(() => undefined)
    void scheduleBlocoReminders(reminders(blocos, marcas)).catch(() => undefined)
  }

  // sem rede, entra na fila offline; outro erro aparece para a pessoa
  const remote = async (kind: PendingKind, id: string, fn: () => Promise<void>) =>
  {
    if (isGuest()) return
    try
    {
      await syncOrQueue(kind, id, fn)
    }
    catch (e)
    {
      set({ error: friendlyError(e) })
    }
  }

  return {
    blocos: [],
    marcas: [],
    loaded: false,
    error: null,

    hydrate: async () =>
    {
      try
      {
        const raw = await readPersisted(KEY)
        if (raw)
        {
          const parsed = JSON.parse(raw) as { blocos?: Bloco[]; marcas?: BlocoMarca[] }
          set({ blocos: parsed.blocos ?? [], marcas: parsed.marcas ?? [] })
        }
      }
      catch
      {
        // cache corrompido: começa do banco
      }
      if (!isGuest())
      {
        try
        {
          set(await fetchBlocos())
        }
        catch (e)
        {
          set({ error: friendlyError(e, 'Não foi possível carregar o Meu Mundo.') })
        }
      }
      set({ loaded: true })
      void get().loadPhoneEvents(false)
      await persist()
    },

    save: async (b) =>
    {
      const exists = get().blocos.some((x) => x.id === b.id)
      set({ blocos: exists ? get().blocos.map((x) => (x.id === b.id ? b : x)) : [...get().blocos, b] })
      await persist()
      await remote('bloco', b.id, () => upsertBloco(b))
    },

    remove: async (id) =>
    {
      set({ blocos: get().blocos.filter((x) => x.id !== id), marcas: get().marcas.filter((m) => m.blocoId !== id) })
      await persist()
      await remote('bloco-archive', id, () => archiveBloco(id))
    },

    mark: async (blocoId, dia, patch) =>
    {
      const prev = get().marcas.find((m) => m.blocoId === blocoId && m.dia === dia)
      const next: BlocoMarca = {
        blocoId,
        dia,
        status: patch.status !== undefined ? patch.status : prev?.status ?? null,
        horaMinutos: patch.horaMinutos !== undefined ? patch.horaMinutos : prev?.horaMinutos ?? null,
      }
      set({ marcas: [...get().marcas.filter((m) => m !== prev), next] })
      await persist()
      await remote('marca', `${blocoId}|${dia}`, () => upsertMarca(next))
    },

    clearError: () => set({ error: null }),

    adoptRotina: async (sug) =>
    {
      await get().save(rotinaDaSugestao(sug, newBlocoId(), todayIso()))
      for (const id of sug.futuros) await get().remove(id)
    },

    dismissRotina: async (chave) =>
    {
      // fica nas preferências da conta: vale em qualquer aparelho
      const prefs = usePrefsStore.getState()
      const off = prefs.prefs.mundo_rotinas_off ?? []
      await prefs.patch({ mundo_rotinas_off: [...off.filter((c) => c !== chave), chave] })
    },

    importarRotina: async (habitos) =>
    {
      const novos = habitosComoBlocos(habitos, todayIso(), newBlocoId)
      for (const b of novos) await get().save(b)
      await usePrefsStore.getState().patch({ mundo_rotina_importada: true })
      return novos.length
    },

    novoBlocoPedido: 0,
    pedirNovoBloco: () => set({ novoBlocoPedido: get().novoBlocoPedido + 1 }),

    phoneEvents: [],
    phoneLinked: false,

    loadPhoneEvents: async (ask = false) =>
    {
      try
      {
        const from = addDaysIso(todayIso(), -7)
        const events = await readPhoneCalendarEvents(from, addDaysIso(from, 28), ask)
        if (events) set({ phoneEvents: events, phoneLinked: true })
      }
      catch
      {
        // sem módulo de agenda no aparelho
      }
    },

  }
})

registerSyncExecutor('bloco', async (id) =>
{
  const b = useMeuMundoStore.getState().blocos.find((x) => x.id === id)
  if (b) await upsertBloco(b)
})
registerSyncExecutor('bloco-archive', archiveBloco)
registerSyncExecutor('marca', async (key) =>
{
  const [blocoId, dia] = key.split('|')
  const m = useMeuMundoStore.getState().marcas.find((x) => x.blocoId === blocoId && x.dia === dia)
  if (m) await upsertMarca(m)
})
