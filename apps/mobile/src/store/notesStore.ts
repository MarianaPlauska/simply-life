import { create } from 'zustand'
import {
  fetchAnotacoes,
  insertAnotacao,
  insertAnotacaoCompleta,
  patchAnotacao,
  removeAnotacao,
  type Anotacao,
  type AnotacaoTipo,
} from '../lib/sync/notes'
import { readLocalJson, writeLocalJson } from '../lib/localJsonStore'
import { useActivityStore } from './activityStore'
import { useAuthStore } from './authStore'

/**
 * Anotações primeiro no aparelho: a lista fica guardada localmente e funciona sem internet.
 * Id negativo = criada sem conexão (ainda não existe no servidor). `pendentes` = ids com
 * mudança que não chegou ao servidor. `removidos` = exclusões a enviar.
 */
type Cache = { items: Anotacao[]; pendentes: number[]; removidos: number[]; dono?: string | null }

const KEY = 'sunfy-notes-cache-v1'

const DEFAULTS: Record<AnotacaoTipo, { titulo: string; conteudo: string }> = {
  diario: { titulo: 'Diário', conteudo: '' },
  lembrete: { titulo: 'Lembrete', conteudo: '' },
  lista: { titulo: 'Lista', conteudo: '' },
  nota: { titulo: 'Anotação', conteudo: '' },
}

type NotesState = Cache & {
  loading: boolean
  carregado: boolean
  refresh: () => Promise<void>
  create: (tipo?: AnotacaoTipo) => Promise<Anotacao | null>
  update: (id: number, patch: Partial<Pick<Anotacao, 'titulo' | 'conteudo' | 'fixado'>>) => Promise<void>
  remove: (id: number) => Promise<void>
}

export const useNotesStore = create<NotesState>((set, get) =>
{
  const salvar = () =>
  {
    const { items, pendentes, removidos } = get()
    void writeLocalJson(KEY, { items, pendentes, removidos, dono: useAuthStore.getState().userId } satisfies Cache)
  }

  const carregar = async () =>
  {
    if (get().carregado) return
    const c = await readLocalJson<Cache>(KEY)
    // o que já entrou na memória nesta sessão vale mais que o cache; cache de outra conta não entra
    if (c && c.dono === useAuthStore.getState().userId && get().items.length === 0) set({ items: c.items ?? [], pendentes: c.pendentes ?? [], removidos: c.removidos ?? [] })
    set({ carregado: true })
  }

  /** Manda ao servidor o que ficou no aparelho. Falhou: fica para a próxima. */
  const enviar = async () =>
  {
    for (const id of [...get().removidos])
    {
      try
      {
        await removeAnotacao(id)
        set({ removidos: get().removidos.filter((r) => r !== id) })
      }
      catch { /* sem conexão: tenta de novo depois */ }
    }
    for (const n of get().items.filter((i) => i.id < 0))
    {
      try
      {
        const row = await insertAnotacaoCompleta(n)
        if (!row) continue
        set({
          items: get().items.map((i) => (i.id === n.id ? { ...row, ...pick(get().items.find((x) => x.id === n.id) ?? n) } : i)),
          pendentes: get().pendentes.filter((p) => p !== n.id).concat(row.id),
        })
      }
      catch { /* idem */ }
    }
    for (const id of get().pendentes.filter((p) => p > 0))
    {
      const n = get().items.find((i) => i.id === id)
      if (!n)
      {
        set({ pendentes: get().pendentes.filter((p) => p !== id) })
        continue
      }
      try
      {
        await patchAnotacao(id, pick(n))
        set({ pendentes: get().pendentes.filter((p) => p !== id) })
      }
      catch { /* idem */ }
    }
    salvar()
  }

  return {
    items: [],
    pendentes: [],
    removidos: [],
    loading: false,
    carregado: false,

    refresh: async () =>
    {
      set({ loading: true })
      await carregar()
      try
      {
        await enviar()
        const servidor = await fetchAnotacoes()
        const { items, pendentes, removidos } = get()
        // o que ainda não subiu continua como está no aparelho
        const locais = items.filter((i) => i.id < 0 || pendentes.includes(i.id))
        const ids = new Set(locais.map((i) => i.id))
        set({
          items: [...locais.filter((i) => i.id < 0), ...servidor.filter((n) => !removidos.includes(n.id)).map((n) => (ids.has(n.id) ? locais.find((l) => l.id === n.id)! : n))],
          loading: false,
        })
        salvar()
      }
      catch
      {
        set({ loading: false })
      }
    },

    create: async (tipo = 'diario') =>
    {
      await carregar()
      let row: Anotacao | null = null
      try
      {
        row = await insertAnotacao(tipo)
      }
      catch { /* sem conexão: cria no aparelho */ }
      if (!row)
      {
        const base = DEFAULTS[tipo]
        row = { id: -Date.now(), user_id: '', titulo: base.titulo, conteudo: base.conteudo, fixado: 0, categoria: tipo }
      }
      set({ items: [row, ...get().items] })
      salvar()
      useActivityStore.getState().markAction('note')
      return row
    },

    update: async (id, patch) =>
    {
      set({
        items: get().items.map((n) => (n.id === id ? { ...n, ...patch } : n)),
        pendentes: id > 0 && !get().pendentes.includes(id) ? [...get().pendentes, id] : get().pendentes,
      })
      salvar()
      if (patch.conteudo && patch.conteudo.trim())
      {
        useActivityStore.getState().markAction('note')
      }
      if (id < 0) return
      try
      {
        await patchAnotacao(id, patch)
        set({ pendentes: get().pendentes.filter((p) => p !== id) })
        salvar()
      }
      catch { /* fica pendente */ }
    },

    remove: async (id) =>
    {
      set({
        items: get().items.filter((n) => n.id !== id),
        pendentes: get().pendentes.filter((p) => p !== id),
        removidos: id > 0 ? [...get().removidos, id] : get().removidos,
      })
      salvar()
      if (id < 0) return
      try
      {
        await removeAnotacao(id)
        set({ removidos: get().removidos.filter((r) => r !== id) })
        salvar()
      }
      catch { /* fica na fila */ }
    },
  }
})

function pick(n: Anotacao): Pick<Anotacao, 'titulo' | 'conteudo' | 'categoria' | 'fixado'>
{
  return { titulo: n.titulo, conteudo: n.conteudo, categoria: n.categoria, fixado: n.fixado }
}
