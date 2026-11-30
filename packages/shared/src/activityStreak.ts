import { localIsoDaysAgo, localTodayIso, mondayOfLocalWeek } from './dates'

export const STREAK_MILESTONES = [3, 5, 7, 14, 21, 30, 60, 100] as const

/** rest = descanso automático da semana (não quebra o elo) */
export type StreakDayKind = 'action' | 'open' | 'missed' | 'future' | 'today' | 'rest'

export type StreakWeekCell = {
  iso: string
  label: string
  dayNum: number
  kind: StreakDayKind
}

export type StreakMonthCell = {
  iso: string
  dayNum: number
  inMonth: boolean
  kind: StreakDayKind
}

const WEEK_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']

/** @deprecated Use `calcularElo` (elo.ts): tem descanso semanal e recorde sem janela. */
export function consecutiveLocalActivity(
  isoDates: string[],
  ref = new Date(),
  windowDays = 90,
): { current: number; record: number; weekLogged: number }
{
  const set = new Set(isoDates)
  const today = localTodayIso(ref)
  let cursor = today
  if (!set.has(cursor))
  {
    cursor = localIsoDaysAgo(1, ref)
  }

  let current = 0
  while (set.has(cursor))
  {
    current += 1
    const d = new Date(`${cursor}T12:00:00`)
    d.setDate(d.getDate() - 1)
    cursor = localTodayIso(d)
  }

  let record = 0
  let run = 0
  for (let i = windowDays - 1; i >= 0; i -= 1)
  {
    const iso = localIsoDaysAgo(i, ref)
    if (set.has(iso))
    {
      run += 1
      if (run > record) record = run
    }
    else
    {
      run = 0
    }
  }

  let weekLogged = 0
  for (let i = 0; i < 7; i += 1)
  {
    if (set.has(localIsoDaysAgo(i, ref))) weekLogged += 1
  }

  return { current, record: Math.max(record, current), weekLogged }
}

function kindForIso(
  iso: string,
  action: Set<string>,
  open: Set<string>,
  today: string,
  rest?: Set<string>,
): StreakDayKind
{
  if (iso > today) return 'future'
  if (action.has(iso)) return 'action'
  if (iso === today) return open.has(iso) ? 'open' : 'today'
  if (rest?.has(iso)) return 'rest'
  if (open.has(iso)) return 'open'
  return 'missed'
}

/** Semana atual (seg a dom) com fogo, descanso, falta ou em andamento. */
export function buildStreakWeek(
  actionDates: string[],
  openDates: string[],
  ref = new Date(),
  restDates: string[] = [],
): StreakWeekCell[]
{
  const action = new Set(actionDates)
  const open = new Set(openDates)
  const rest = new Set(restDates)
  const today = localTodayIso(ref)
  const monday = mondayOfLocalWeek(ref)
  return WEEK_LABELS.map((label, i) =>
  {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const iso = localTodayIso(d)
    return {
      iso,
      label,
      dayNum: d.getDate(),
      kind: kindForIso(iso, action, open, today, rest),
    }
  })
}
