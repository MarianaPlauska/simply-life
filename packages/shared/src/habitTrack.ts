import { addDaysIso } from './dates'


/** Sete dias, do mais antigo ao de hoje. */
export function habitWeek(marked: string[], today: string): boolean[]
{
  const set = new Set(marked)
  const out: boolean[] = []
  for (let i = 6; i >= 0; i--) out.push(set.has(addDaysIso(today, -i)))
  return out
}

export function habitMarkedCount(marked: string[]): number
{
  return new Set(marked.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))).size
}
