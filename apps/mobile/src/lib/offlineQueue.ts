import { readPersisted, writePersisted } from './persistStorage'
import { isNetworkError } from './friendlyError'

/**
 * Fila do que não subiu por falta de internet. Guarda só o tipo e o id: ao reenviar,
 * cada tipo lê o estado atual do item (várias edições offline viram um envio só).
 */
export type PendingKind = 'task' | 'task-archive' | 'bloco' | 'bloco-archive' | 'marca'
type Pending = { kind: PendingKind; id: string }
type Executor = (id: string) => Promise<void>

const KEY = 'simply-life-offline-queue-v1'
const executors: Partial<Record<PendingKind, Executor>> = {}
let pending: Pending[] = []
let loading: Promise<void> | null = null
let flushing: Promise<number> | null = null

function load(): Promise<void>
{
  loading ??= readPersisted(KEY)
    .then((raw) =>
    {
      const saved: Pending[] = raw ? JSON.parse(raw) : []
      // o que entrou antes de terminar de ler continua no fim da fila
      pending = [...saved, ...pending.filter((p) => !saved.some((s) => s.kind === p.kind && s.id === p.id))]
    })
    .catch(() => undefined)
  return loading
}

async function save(): Promise<void>
{
  await writePersisted(KEY, JSON.stringify(pending)).catch(() => undefined)
}

void load()

/** Cada store diz como reenviar os seus itens. */
export function registerSyncExecutor(kind: PendingKind, fn: Executor): void
{
  executors[kind] = fn
}

export function isPending(kind: PendingKind, id: string): boolean
{
  return pending.some((p) => p.kind === kind && p.id === id)
}

export async function enqueue(kind: PendingKind, id: string): Promise<void>
{
  await load()
  pending = [...pending.filter((p) => !(p.kind === kind && p.id === id)), { kind, id }]
  await save()
}

export async function dropPending(kind: PendingKind, id: string): Promise<void>
{
  await load()
  pending = pending.filter((p) => !(p.kind === kind && p.id === id))
  await save()
}

/** Item criado offline ganhou id do servidor: o resto da fila passa a apontar para ele. */
export function renamePending(from: string, to: string): void
{
  // muda no próprio item: o flush compara pela referência do primeiro da fila
  for (const p of pending) if (p.id === from) p.id = to
}

/** Tenta agora; sem rede, guarda para reenviar. Outros erros sobem para quem chamou. */
export async function syncOrQueue(kind: PendingKind, id: string, fn: () => Promise<void>): Promise<void>
{
  try
  {
    await fn()
  }
  catch (e)
  {
    if (!isNetworkError(e)) throw e
    await enqueue(kind, id)
  }
}

/** Reenvia na ordem. Para no primeiro erro de rede; erro de outro tipo descarta o item. */
export function flushQueue(): Promise<number>
{
  flushing ??= (async () =>
  {
    await load()
    let sent = 0
    while (pending.length)
    {
      const head = pending[0]
      try
      {
        await executors[head.kind]?.(head.id)
      }
      catch (e)
      {
        if (isNetworkError(e)) break
        console.warn('[fila offline] descartado', head.kind, e)
      }
      pending = pending.filter((p) => p !== head)
      sent += 1
      await save()
    }
    return sent
  })().finally(() =>
  {
    flushing = null
  })
  return flushing
}

