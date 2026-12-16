import { supabase } from '../supabase'
import type { MobileTask, TaskStatus } from '@simply-life/shared'
import { formatTaskDueTimestamp, parseEvoPct, parseTaskDueTimestamp, todayIso } from '@simply-life/shared'

function mapStatus(raw: string | null | undefined): TaskStatus
{
  const s = (raw || '').toLowerCase()
  if (s === 'done' || s === 'concluido' || s === 'concluída' || s === 'concluida') return 'done'
  if (s === 'doing' || s === 'em_andamento' || s === 'em_progresso' || s === 'progresso') return 'doing'
  return 'todo'
}

/** 1 a 3. Linhas antigas do servidor gravaram texto (alta, media, baixa). */
function prioridadeDaLinha(raw: unknown): 1 | 2 | 3
{
  const n = Number(raw)
  if (n === 1 || n === 2 || n === 3) return n
  const s = String(raw ?? '').toLowerCase()
  if (s === 'alta' || s === 'critica' || s === 'crítica' || s === 'urgente') return 1
  if (s === 'baixa') return 3
  return 2
}

function mapTask(row: Record<string, unknown>): MobileTask
{
  const due = row.data_vencimento ? String(row.data_vencimento) : null
  const parsedDue = parseTaskDueTimestamp(due)
  const status = mapStatus(row.status as string)
  const subtarefas = (row.subtarefas as { id: number; texto?: string; titulo?: string; concluida?: boolean; feito?: boolean }[]) || []
  const checks = subtarefas.map((s) => ({
    id: String(s.id),
    texto: s.texto || s.titulo || 'Item',
    feito: passoFeito(s.concluida, s.feito),
  }))
  const doneCount = checks.filter((c) => c.feito).length
  const anotacao = String(row.notas_locais || row.descricao || '')
  const evo = parseEvoPct(anotacao)
  const progresso = status === 'done'
    ? 1
    : evo != null
      ? evo / 100
      : checks.length > 0
        ? doneCount / checks.length
        : status === 'doing'
          ? 0.4
          : 0

  return {
    id: String(row.id),
    titulo: String(row.titulo || 'Sem título'),
    status,
    dataVencimento: parsedDue.dataVencimento,
    concluidoEm: row.concluido_em ? String(row.concluido_em) : null,
    criadoEm: row.created_at ? String(row.created_at) : null,
    horaMinutos: parsedDue.horaMinutos,
    estimativaMinutos: Number(row.estimativa_minutos) || 30,
    progresso,
    checklist: checks,
    anotacao,
    prioridade: prioridadeDaLinha(row.prioridade),
    origem: row.origem ? String(row.origem) : null,
  }
}

export async function fetchTarefas(): Promise<MobileTask[]>
{
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw new Error('Não autenticado')

  const { data, error } = await supabase
    .from('tarefas_unificadas')
    .select('*, subtarefas(*)')
    .eq('user_id', uid)
    .is('deletado_em', null)
    .order('created_at', { ascending: false })
    .limit(200)

  if (error) throw new Error(error.message)
  return (data || []).map((r) => mapTask(r as Record<string, unknown>))
}

/** "2026-11-12" + 450 min = "2026-11-12T07:30:00-03:00" (com fuso local). */
export function dueComHora(dia: string | null, horaMinutos: number | null): string | null
{
  return formatTaskDueTimestamp(dia, horaMinutos)
}

function statusDb(status: TaskStatus): string
{
  return status === 'done' ? 'concluido' : status === 'doing' ? 'em_andamento' : 'pendente'
}

export async function createTarefa(
  titulo: string,
  notas?: string,
  extra?: {
    dataVencimento?: string | null
    horaMinutos?: number | null
    estimativaMinutos?: number
    prioridade?: 1 | 2 | 3
    status?: TaskStatus
  },
): Promise<MobileTask>
{
  const { data: auth } = await supabase.auth.getUser()
  const uid = auth.user?.id
  if (!uid) throw new Error('Não autenticado')

  const dueDate = extra && Object.prototype.hasOwnProperty.call(extra, 'dataVencimento')
    ? extra.dataVencimento ?? null
    : todayIso()
  const due = dueComHora(dueDate, extra?.horaMinutos ?? null)
  const dbStatus = statusDb(extra?.status ?? 'todo')

  const row: Record<string, unknown> = {
    user_id: uid,
    titulo: titulo.trim(),
    notas_locais: notas?.trim() || null,
    status: dbStatus,
    origem: 'mobile',
    score_urgencia: extra?.prioridade === 1 ? 80 : extra?.prioridade === 3 ? 30 : 50,
    data_vencimento: due,
    prioridade: extra?.prioridade ?? 2,
    estimativa_minutos: extra?.estimativaMinutos ?? 30,
  }
  const insert = () => supabase.from('tarefas_unificadas').insert(row).select('*, subtarefas(*)').single()
  let { data, error } = await insert()
  // banco sem a coluna (migracao 082 pendente): salva a tarefa sem o tempo estimado
  if (error && /estimativa_minutos/i.test(error.message))
  {
    delete row.estimativa_minutos
    ;({ data, error } = await insert())
  }

  if (error) throw new Error(error.message)
  return mapTask(data as Record<string, unknown>)
}

export async function updateTarefaStatus(taskId: string, done: boolean): Promise<void>
{
  await persistTaskStatus(taskId, done ? 'done' : 'todo')
}

export async function persistTaskStatus(taskId: string, status: TaskStatus): Promise<void>
{
  const { error } = await supabase
    .from('tarefas_unificadas')
    .update({ status: statusDb(status) })
    .eq('id', Number(taskId))

  if (error) throw new Error(error.message)
}

export async function updateTarefaDue(taskId: string, due: string | null): Promise<void>
{
  const { error } = await supabase
    .from('tarefas_unificadas')
    .update({ data_vencimento: due })
    .eq('id', Number(taskId))

  if (error) throw new Error(error.message)
}

export async function archiveTarefa(taskId: string): Promise<void>
{
  const { error } = await supabase
    .from('tarefas_unificadas')
    .update({ deletado_em: new Date().toISOString() })
    .eq('id', Number(taskId))

  if (error) throw new Error(error.message)
}

export async function patchTarefa(
  taskId: string,
  fields: {
    titulo?: string
    notas_locais?: string | null
    prioridade?: number
    estimativa_minutos?: number
    data_vencimento?: string | null
  },
): Promise<void>
{
  let { error } = await supabase
    .from('tarefas_unificadas')
    .update(fields)
    .eq('id', Number(taskId))
  // banco sem a coluna (migracao 082 pendente): grava o resto
  if (error && /estimativa_minutos/i.test(error.message))
  {
    const { estimativa_minutos: _skip, ...rest } = fields
    error = Object.keys(rest).length
      ? (await supabase.from('tarefas_unificadas').update(rest).eq('id', Number(taskId))).error
      : null
  }

  if (error) throw new Error(error.message)
}

export async function insertSubtarefa(taskId: string, titulo: string): Promise<{ id: string; texto: string; feito: boolean }>
{
  const { data, error } = await supabase
    .from('subtarefas')
    .insert({ tarefa_id: Number(taskId), titulo: titulo.trim(), ordem: 99 })
    .select()
    .single()

  if (error) throw new Error(error.message)
  return {
    id: String((data as { id: number }).id),
    texto: titulo.trim(),
    feito: false,
  }
}

/** 0 e false contam como aberto. Null num campo cai no outro. */
function passoFeito(concluida: unknown, feito: unknown): boolean
{
  if (concluida === true || concluida === 1 || concluida === '1') return true
  if (concluida === false || concluida === 0 || concluida === '0') return false
  return feito === true || feito === 1 || feito === '1'
}

export async function toggleSubtarefa(taskId: string, subId: string, feito: boolean): Promise<void>
{
  const { data, error } = await supabase
    .from('subtarefas')
    .update({ concluida: feito ? 1 : 0 })
    .eq('id', Number(subId))
    .eq('tarefa_id', Number(taskId))
    .select('id')

  if (!error && data && data.length > 0) return

  // schema legado pode usar "feito"
  const alt = await supabase
    .from('subtarefas')
    .update({ feito })
    .eq('id', Number(subId))
    .select('id')
  if (alt.error || !alt.data?.length)
  {
    throw new Error(alt.error?.message || error?.message || 'Subtarefa não atualizada')
  }
}

export async function deleteSubtarefa(taskId: string, subId: string): Promise<void>
{
  const { error } = await supabase
    .from('subtarefas')
    .delete()
    .eq('id', Number(subId))
    .eq('tarefa_id', Number(taskId))
  if (error) throw new Error(error.message)
}

/** Envia o estado inteiro da tarefa (usado pelo patch e pela fila offline). */
export async function pushTarefaState(t: MobileTask, statusMudou = true): Promise<void>
{
  await patchTarefa(t.id, {
    titulo: t.titulo,
    notas_locais: t.anotacao || null,
    prioridade: t.prioridade,
    estimativa_minutos: t.estimativaMinutos,
    data_vencimento: dueComHora(t.dataVencimento, t.horaMinutos),
  })
  if (statusMudou) await persistTaskStatus(t.id, t.status)
}
