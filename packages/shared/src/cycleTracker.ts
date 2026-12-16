/**
 * Ciclo menstrual (opt-in, determinístico, sem diagnóstico clínico).
 * Calcula duração média do ciclo e janelas para cruzar energia, foco e padrões.
 */
import { addDaysIso } from './dates'

export type CycleEntry = {
  inicio: string
  fim?: string | null
}

export type CyclePhase = 'menstrual' | 'folicular' | 'ovulatoria' | 'lutea' | 'pre_menstrual'

export const CYCLE_PHASE_LABELS: Record<CyclePhase, string> = {
  menstrual: 'Menstruação',
  folicular: 'Fase folicular',
  ovulatoria: 'Janela ovulatória',
  lutea: 'Fase lútea',
  pre_menstrual: 'Pré-menstrual',
}

export type CycleStats = {
  cicloMedioDias: number
  duracaoMediaDias: number
  ultimoInicio: string | null
  diaDoCiclo: number | null
  fase: CyclePhase | null
  proximoInicioPrevisto: string | null
  diasParaProximo: number | null
  janelaSensivel: boolean
}

const DAY_MS = 86_400_000

function isoToUtcMs(iso: string): number
{
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return Date.UTC(y, (m || 1) - 1, d || 1)
}

function diffDaysIso(fromIso: string, toIso: string): number
{
  return Math.round((isoToUtcMs(toIso) - isoToUtcMs(fromIso)) / DAY_MS)
}

export function computeCycleStats(entries: CycleEntry[], todayIso: string): CycleStats
{
  const sorted = [...entries]
    .filter((e) => /^\d{4}-\d{2}-\d{2}/.test(e.inicio))
    .map((e) => ({
      inicio: e.inicio.slice(0, 10),
      fim: e.fim && /^\d{4}-\d{2}-\d{2}/.test(e.fim) ? e.fim.slice(0, 10) : null,
    }))
    .sort((a, b) => a.inicio.localeCompare(b.inicio))

  if (sorted.length === 0)
  {
    return {
      cicloMedioDias: 28,
      duracaoMediaDias: 5,
      ultimoInicio: null,
      diaDoCiclo: null,
      fase: null,
      proximoInicioPrevisto: null,
      diasParaProximo: null,
      janelaSensivel: false,
    }
  }

  const intervals: number[] = []
  for (let i = 1; i < sorted.length; i += 1)
  {
    const d = diffDaysIso(sorted[i - 1]!.inicio, sorted[i]!.inicio)
    if (d >= 21 && d <= 45) intervals.push(d)
  }
  const recentIntervals = intervals.slice(-6)
  const cicloMedioDias = recentIntervals.length > 0
    ? Math.round(recentIntervals.reduce((a, b) => a + b, 0) / recentIntervals.length)
    : 28

  const durations: number[] = []
  for (const e of sorted)
  {
    if (!e.fim) continue
    const dur = diffDaysIso(e.inicio, e.fim) + 1
    if (dur >= 2 && dur <= 10) durations.push(dur)
  }
  const recentDurations = durations.slice(-6)
  const duracaoMediaDias = recentDurations.length > 0
    ? Math.round(recentDurations.reduce((a, b) => a + b, 0) / recentDurations.length)
    : 5

  // considera o último registro igual ou anterior ao dia de referência (ou o mais recente)
  const upToToday = sorted.filter((e) => e.inicio <= todayIso)
  const active = upToToday[upToToday.length - 1] ?? sorted[sorted.length - 1]!
  const ultimoInicio = active.inicio
  const rawDay = diffDaysIso(ultimoInicio, todayIso) + 1
  if (rawDay < 1)
  {
    return {
      cicloMedioDias,
      duracaoMediaDias,
      ultimoInicio,
      diaDoCiclo: null,
      fase: null,
      proximoInicioPrevisto: addDaysIso(ultimoInicio, cicloMedioDias),
      diasParaProximo: null,
      janelaSensivel: false,
    }
  }

  const diaDoCiclo = rawDay
  const proximoInicioPrevisto = addDaysIso(ultimoInicio, cicloMedioDias)
  const diasParaProximo = diffDaysIso(todayIso, proximoInicioPrevisto)
  const fluxoAtual = active.fim && active.fim >= ultimoInicio
    ? Math.min(10, Math.max(2, diffDaysIso(ultimoInicio, active.fim) + 1))
    : duracaoMediaDias
  const emFluxo = active.fim == null
    ? diaDoCiclo <= fluxoAtual
    : todayIso <= active.fim

  const ovDia = Math.max(fluxoAtual + 2, cicloMedioDias - 14)
  let fase: CyclePhase
  if (emFluxo) fase = 'menstrual'
  else if (diaDoCiclo < ovDia - 2) fase = 'folicular'
  else if (diaDoCiclo <= ovDia + 1) fase = 'ovulatoria'
  else if (diasParaProximo <= 5) fase = 'pre_menstrual'
  else fase = 'lutea'

  const janelaSensivel = (diasParaProximo >= 0 && diasParaProximo <= 5) || diaDoCiclo === 1 || diaDoCiclo === 2

  return {
    cicloMedioDias,
    duracaoMediaDias,
    ultimoInicio,
    diaDoCiclo,
    fase,
    proximoInicioPrevisto,
    diasParaProximo,
    janelaSensivel,
  }
}

export function isCycleSensitiveOn(entries: CycleEntry[], dayIso: string): boolean
{
  const stats = computeCycleStats(entries, dayIso)
  return stats.janelaSensivel
}
