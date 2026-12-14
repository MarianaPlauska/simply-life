import type { MobileTask } from './tasks'

const CODIGO = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA']

export type MetaDaTarefa = {
  weekdays: string[]
  durationMin: number | null
  link: string | null
  image: boolean
}

/** Lê as marcas gravadas na anotação (recorrência, duração, link). */
export function metaDaTarefa(notas: string | null | undefined): MetaDaTarefa
{
  const text = notas ?? ''
  const rrule = /RRULE:FREQ=WEEKLY;BYDAY=([A-Z,]+)/.exec(text)
  const dur = /(?:^|\n)DUR:(\d{1,3})/.exec(text)
  const img = /(?:^|\n)IMG:(\S+)/.exec(text)
  const link = img ?? /(?:^|\n)LINK:(\S+)/.exec(text)
  const minutes = dur ? Number(dur[1]) : null
  return {
    weekdays: rrule ? rrule[1].split(',').filter(Boolean) : [],
    durationMin: minutes != null && minutes > 0 ? minutes : null,
    link: link?.[1] ?? null,
    image: Boolean(img),
  }
}

function codigoDoDia(iso: string): string
{
  const [y, m, d] = iso.split('-').map(Number)
  const dow = new Date(y, (m ?? 1) - 1, d ?? 1).getDay()
  return CODIGO[dow] ?? 'SU'
}

/**
 * A tarefa entra no dia se a data bate, se não tem data e o dia é hoje,
 * ou se a recorrência semanal inclui esse dia a partir da primeira ocorrência.
 */
export function tarefaNoDia(
  task: Pick<MobileTask, 'dataVencimento' | 'anotacao' | 'status'>,
  dayIso: string,
  today: string,
): boolean
{
  const due = task.dataVencimento?.slice(0, 10) ?? null
  const meta = metaDaTarefa(task.anotacao)
  if (meta.weekdays.length > 0 && task.status !== 'done')
  {
    if (due && dayIso < due) return false
    return meta.weekdays.includes(codigoDoDia(dayIso))
  }
  if (due) return due === dayIso
  return dayIso === today && task.status !== 'done'
}
