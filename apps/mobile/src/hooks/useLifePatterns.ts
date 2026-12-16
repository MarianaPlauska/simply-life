import { useEffect, useMemo, useState } from 'react'
import {
  findLifePatterns,
  isCycleSensitiveOn,
  lifePatternDays,
  localTodayIso,
  strongSignalsCount,
  type DaySeries,
  type LifePattern,
  type LifeSeries,
} from '@simply-life/shared'
import { useAuthStore } from '../store/authStore'
import { useDataStore } from '../store/dataStore'
import { useHealthExtrasStore } from '../store/healthExtrasStore'
import { fetchHabitHistory } from '../lib/sync/habitHistorico'

const WINDOW_DAYS = 60

function isoDaysAgo(n: number): string
{
  const d = new Date()
  d.setDate(d.getDate() - n)
  return localTodayIso(d)
}

function toSeries(rows: { data: string; valor: number }[]): DaySeries
{
  return Object.fromEntries(rows.map((r) => [r.data.slice(0, 10), r.valor]))
}

/** Padrões entre sono, água, treino, humor, gastos, tarefas, medicação, sinais e ciclo dos últimos 60 dias. */
export function useLifePatterns(): { patterns: LifePattern[]; series: LifeSeries; loading: boolean; daysLogged: number }
{
  const isGuest = useAuthStore((s) => s.isGuest)
  const humor = useDataStore((s) => s.humor)
  const finance = useDataStore((s) => s.finance)
  const tasks = useDataStore((s) => s.tasks)
  const signalsByDay = useHealthExtrasStore((s) => s.signalsByDay)
  const medLogsByDay = useHealthExtrasStore((s) => s.medLogsByDay)
  const cycleEnabled = useHealthExtrasStore((s) => s.cycleEnabled)
  const cycleEntries = useHealthExtrasStore((s) => s.cycleEntries)
  const hydrateExtras = useHealthExtrasStore((s) => s.hydrate)

  const [habits, setHabits] = useState<Pick<LifeSeries, 'sleep' | 'water' | 'workout'>>({ sleep: {}, water: {}, workout: {} })
  const [loading, setLoading] = useState(true)
  const from = isoDaysAgo(WINDOW_DAYS)
  const to = isoDaysAgo(0)

  useEffect(() =>
  {
    void hydrateExtras()
  }, [hydrateExtras])

  useEffect(() =>
  {
    if (isGuest)
    {
      setLoading(false)
      return
    }
    let alive = true
    const safe = (tipo: string) => fetchHabitHistory(tipo, from, to).catch(() => [])
    void Promise.all([safe('sono'), safe('agua'), safe('treino')]).then(([sono, agua, treino]) =>
    {
      if (!alive) return
      setHabits({ sleep: toSeries(sono), water: toSeries(agua), workout: toSeries(treino) })
      setLoading(false)
    })
    return () =>
    {
      alive = false
    }
  }, [isGuest, from, to])

  return useMemo(() =>
  {
    const inWindow = (d: string) => d >= from && d <= to
    const mood: DaySeries = {}
    const moodCount: DaySeries = {}
    for (const h of humor ?? [])
    {
      const d = (h.data || '').slice(0, 10)
      if (!inWindow(d)) continue
      mood[d] = (mood[d] ?? 0) + h.humor
      moodCount[d] = (moodCount[d] ?? 0) + 1
    }
    for (const d of Object.keys(mood)) mood[d] = mood[d] / moodCount[d]

    // contas fixas não dizem nada sobre o dia: entram só gastos do dia a dia
    const spend: DaySeries = {}
    for (const t of finance ?? [])
    {
      const d = (t.data || '').slice(0, 10)
      if (t.tipo !== 'despesa' || t.fixaId || t.transferPairId || !inWindow(d)) continue
      spend[d] = (spend[d] ?? 0) + Math.abs(t.valor)
    }

    const tasksDone: DaySeries = {}
    for (const t of tasks ?? [])
    {
      const d = (t.concluidoEm || '').slice(0, 10)
      if (t.status !== 'done' || !inWindow(d)) continue
      tasksDone[d] = (tasksDone[d] ?? 0) + 1
    }

    const strongSignals: DaySeries = {}
    for (const [d, sig] of Object.entries(signalsByDay))
    {
      if (!inWindow(d)) continue
      strongSignals[d] = strongSignalsCount(sig) > 0 ? 1 : 0
    }

    const medsAdherence: DaySeries = {}
    for (const [d, logs] of Object.entries(medLogsByDay))
    {
      if (!inWindow(d) || logs.length === 0) continue
      const skipped = logs.some((l) => l.status === 'pulado')
      medsAdherence[d] = skipped ? 0 : 1
    }

    const cycleSensitive: DaySeries = {}
    if (cycleEnabled && cycleEntries.length > 0)
    {
      for (const d of Object.keys(mood))
      {
        cycleSensitive[d] = isCycleSensitiveOn(cycleEntries, d) ? 1 : 0
      }
    }

    const series: LifeSeries = {
      ...habits,
      mood,
      spend,
      tasksDone,
      ...(Object.keys(strongSignals).length > 0 ? { strongSignals } : {}),
      ...(Object.keys(medsAdherence).length > 0 ? { medsAdherence } : {}),
      ...(Object.keys(cycleSensitive).length > 0 ? { cycleSensitive } : {}),
    }
    return {
      patterns: findLifePatterns(series),
      series,
      loading,
      daysLogged: lifePatternDays(series).length,
    }
  }, [habits, humor, finance, tasks, signalsByDay, medLogsByDay, cycleEnabled, cycleEntries, loading, from, to])
}

