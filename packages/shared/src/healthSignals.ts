/** Sinais físicos rápidos por dia (opt-in, sem diagnóstico clínico). */

export type HealthSignalId =
  | 'dor_cabeca'
  | 'nevoa_mental'
  | 'tensao_ansiedade'
  | 'colica'
  | 'fadiga_fisica'
  | 'digestao'

export type SignalIntensity = 1 | 2

export type DaySignals = Partial<Record<HealthSignalId, SignalIntensity>>

export type SignalsByDay = Record<string, DaySignals>

export const HEALTH_SIGNALS: { id: HealthSignalId; label: string }[] = [
  { id: 'dor_cabeca', label: 'Dor de cabeça' },
  { id: 'nevoa_mental', label: 'Névoa mental' },
  { id: 'tensao_ansiedade', label: 'Tensão física' },
  { id: 'colica', label: 'Cólica' },
  { id: 'fadiga_fisica', label: 'Fadiga' },
  { id: 'digestao', label: 'Digestão' },
]

export function nextSignalIntensity(cur?: SignalIntensity | null): SignalIntensity | null
{
  if (cur == null) return 1
  if (cur === 1) return 2
  return null
}

export function strongSignalsCount(day?: DaySignals | null): number
{
  if (!day) return 0
  let count = 0
  for (const val of Object.values(day))
  {
    if (val === 2) count += 1
  }
  return count
}

export function summarizeSignalsPeriod(
  byDay: SignalsByDay,
  fromIso: string,
  toIso: string,
): { id: HealthSignalId; label: string; dias: number; fortes: number }[]
{
  const counts = new Map<HealthSignalId, { dias: number; fortes: number }>()
  for (const [iso, day] of Object.entries(byDay))
  {
    const d = iso.slice(0, 10)
    if (d < fromIso || d > toIso || !day) continue
    for (const s of HEALTH_SIGNALS)
    {
      const v = day[s.id]
      if (!v) continue
      const cur = counts.get(s.id) ?? { dias: 0, fortes: 0 }
      cur.dias += 1
      if (v === 2) cur.fortes += 1
      counts.set(s.id, cur)
    }
  }
  return HEALTH_SIGNALS
    .map((s) => ({
      id: s.id,
      label: s.label,
      dias: counts.get(s.id)?.dias ?? 0,
      fortes: counts.get(s.id)?.fortes ?? 0,
    }))
    .filter((x) => x.dias > 0)
    .sort((a, b) => b.dias - a.dias || b.fortes - a.fortes)
}
