import { localIsoDaysAgo, localTodayIso, mondayOfLocalWeek, startOfDay } from './dates'

export type TaskStatus = 'todo' | 'doing' | 'done'

export interface MobileTask
{
  id: string
  titulo: string
  status: TaskStatus
  dataVencimento: string | null
  /** minutos desde meia-noite, para timeline */
  horaMinutos: number | null
  estimativaMinutos: number
  progresso: number
  checklist: { id: string; texto: string; feito: boolean }[]
  anotacao: string
  prioridade: 1 | 2 | 3
  /** quando foi concluída (ISO). Banco: concluido_em (migração 059) */
  concluidoEm?: string | null
  /** quando foi criada (ISO). Banco: created_at */
  criadoEm?: string | null
  /** app de origem. Banco: origem ("mobile", "orbis", "gmail"...) */
  origem?: string | null
}

/** Tarefa sem estimativa conta meia hora. */
export const MINUTOS_SEM_ESTIMATIVA = 30

/** Minutos de uma tarefa: a estimativa dela, ou 30 quando não tem. */
export function minutosDaTarefa(t: Pick<MobileTask, 'estimativaMinutos'>): number
{
  return t.estimativaMinutos > 0 ? t.estimativaMinutos : MINUTOS_SEM_ESTIMATIVA
}

export type DueBucket = 'vencido' | 'hoje' | 'esta_semana' | 'proxima_semana' | 'sem_prazo' | 'concluido'

export const DUE_BUCKET_LABELS: Record<DueBucket, string> = {
  vencido: 'Passou da data',
  hoje: 'Prazo hoje',
  esta_semana: 'Esta semana',
  proxima_semana: 'Próximas semanas',
  sem_prazo: 'Intenções',
  concluido: 'Já concluídas',
}

/** Colunas ativas do Kanban (sem concluídas) */
export const ACTIVE_DUE_BUCKETS: DueBucket[] = [
  'vencido',
  'hoje',
  'esta_semana',
  'proxima_semana',
  'sem_prazo',
]

export type DueBucketGroup = {
  id: DueBucket
  label: string
  tasks: MobileTask[]
}

export function groupTasksByDueBucket(
  tasks: MobileTask[] | null | undefined,
  ref = new Date(),
): DueBucketGroup[]
{
  const buckets: Record<string, MobileTask[]> = {}
  for (const id of ACTIVE_DUE_BUCKETS)
  {
    buckets[id] = []
  }

  for (const task of tasks ?? [])
  {
    const id = classifyDueBucket(task.dataVencimento, task.status, ref)
    if (id === 'concluido') continue
    if (!buckets[id]) buckets[id] = []
    buckets[id].push(task)
  }

  return ACTIVE_DUE_BUCKETS.map((id) => ({
    id,
    label: DUE_BUCKET_LABELS[id],
    tasks: buckets[id] ?? [],
  }))
}

const MS_PER_DAY = 86_400_000

export function classifyDueBucket(
  dataVencimento: string | null,
  status: TaskStatus,
  now = new Date(),
): DueBucket
{
  if (status === 'done') return 'concluido'
  if (!dataVencimento) return 'sem_prazo'
  const due = new Date(`${dataVencimento.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(due.getTime())) return 'sem_prazo'
  const diff = Math.round(
    (startOfDay(due).getTime() - startOfDay(now).getTime()) / MS_PER_DAY,
  )
  if (diff < 0) return 'vencido'
  if (diff === 0) return 'hoje'
  if (diff <= 7) return 'esta_semana'
  return 'proxima_semana'
}

export function partitionTodayTimeline(tasks: MobileTask[], ref = new Date()): MobileTask[]
{
  const iso = localTodayIso(ref)
  return tasks
    .filter((t) => t.status !== 'done')
    .filter((t) =>
    {
      if (t.dataVencimento?.slice(0, 10) === iso) return true
      if (t.horaMinutos != null && !t.dataVencimento) return true
      return classifyDueBucket(t.dataVencimento, t.status, ref) === 'hoje'
    })
    .sort((a, b) => (a.horaMinutos ?? 9999) - (b.horaMinutos ?? 9999))
}

export type PriorityTodayItem = {
  task: MobileTask
  bucket: 'vencido' | 'hoje'
}

/**
 * Home orquestradora - só "Passou da data" + "Prazo hoje".
 * Ordem: vencido primeiro, depois hoje; mais antigo primeiro.
 */
export function priorityTodayTasks(
  tasks: MobileTask[] | null | undefined,
  ref = new Date(),
  limit = 4,
): PriorityTodayItem[]
{
  const list = (tasks ?? [])
    .filter((t) => t.status !== 'done')
    .map((task) =>
    {
      const bucket = classifyDueBucket(task.dataVencimento, task.status, ref)
      return { task, bucket }
    })
    .filter((x): x is PriorityTodayItem => x.bucket === 'vencido' || x.bucket === 'hoje')
    .sort((a, b) =>
    {
      if (a.bucket !== b.bucket) return a.bucket === 'vencido' ? -1 : 1
      const da = a.task.dataVencimento || ''
      const db = b.task.dataVencimento || ''
      if (da !== db) return da.localeCompare(db)
      return (a.task.horaMinutos ?? 9999) - (b.task.horaMinutos ?? 9999)
    })
  return list.slice(0, limit)
}

export function formatTimelineHour(hour: number): string
{
  return `${String(hour).padStart(2, '0')}:00`
}

export function minutesToLabel(total: number): string
{
  const h = Math.floor(total / 60)
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Data ISO (YYYY-MM-DD) alvo para um bucket de prazo */
export function dueDateForBucket(bucket: DueBucket, ref = new Date()): string | null
{
  const d = new Date(ref)
  d.setHours(12, 0, 0, 0)
  if (bucket === 'sem_prazo' || bucket === 'concluido') return null
  if (bucket === 'hoje') return d.toISOString().slice(0, 10)
  if (bucket === 'vencido')
  {
    d.setDate(d.getDate() - 1)
    return d.toISOString().slice(0, 10)
  }
  if (bucket === 'esta_semana')
  {
    d.setDate(d.getDate() + 3)
    return d.toISOString().slice(0, 10)
  }
  d.setDate(d.getDate() + 10)
  return d.toISOString().slice(0, 10)
}

/**
 * Tarefas concluídas em cada dia LOCAL da conclusão (concluido_em do banco ou
 * o registro do aparelho em `doneOn`). Nunca usa o vencimento: concluir hoje
 * uma tarefa atrasada conta hoje, não no dia do prazo.
 */
function doneCountByDay(
  tasks: MobileTask[] | null | undefined,
  doneOn?: Map<string, string>,
): Map<string, number>
{
  const byTask = new Map<string, string>(doneOn ?? [])
  for (const t of tasks ?? [])
  {
    if (t.status !== 'done' || !t.concluidoEm) continue
    const d = new Date(t.concluidoEm)
    if (!Number.isNaN(d.getTime())) byTask.set(t.id, localTodayIso(d))
  }
  const done = new Set((tasks ?? []).filter((t) => t.status === 'done').map((t) => t.id))
  const map = new Map<string, number>()
  for (const [id, iso] of byTask)
  {
    if (tasks && !done.has(id)) continue
    map.set(iso, (map.get(iso) ?? 0) + 1)
  }
  return map
}

/** Tarefas concluídas por dia (local), dos últimos `days` dias. */
export function taskActivityByDay(
  tasks: MobileTask[] | null | undefined,
  days: number,
  ref = new Date(),
  doneOn?: Map<string, string>,
): { iso: string; count: number }[]
{
  const map = doneCountByDay(tasks, doneOn)
  const out: { iso: string; count: number }[] = []
  for (let i = days - 1; i >= 0; i -= 1)
  {
    const iso = localIsoDaysAgo(i, ref)
    out.push({ iso, count: map.get(iso) ?? 0 })
  }
  return out
}

/** Grade alinhada à segunda-feira (colunas = semanas), para heatmap tipo GitHub. */
export function taskActivityGrid(
  tasks: MobileTask[] | null | undefined,
  weeks: number,
  ref = new Date(),
  doneOn?: Map<string, string>,
): { iso: string; count: number }[]
{
  const map = doneCountByDay(tasks, doneOn)
  const start = mondayOfLocalWeek(ref)
  start.setDate(start.getDate() - (weeks - 1) * 7)
  const out: { iso: string; count: number }[] = []
  for (let i = 0; i < weeks * 7; i += 1)
  {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const iso = localTodayIso(d)
    out.push({ iso, count: map.get(iso) ?? 0 })
  }
  return out
}
