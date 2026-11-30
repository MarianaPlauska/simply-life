/**
 * Dia de hoje no calendário local do aparelho. Antes usava UTC e, no Brasil
 * (UTC-3), "hoje" virava amanhã depois das 21h.
 */
export function todayIso(ref = new Date()): string
{
  return localTodayIso(ref)
}

/** Dia civil no fuso do aparelho — check-in e água não mudam à meia-noite UTC. */
export function localTodayIso(ref = new Date()): string
{
  const y = ref.getFullYear()
  const m = String(ref.getMonth() + 1).padStart(2, '0')
  const d = String(ref.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** N dias atrás no calendário local (era UTC; ver todayIso). */
export function isoDaysAgo(days: number, ref = new Date()): string
{
  return localIsoDaysAgo(days, ref)
}

/** Soma/subtrai dias no calendário local (ofensiva e água). */
export function localIsoDaysAgo(days: number, ref = new Date()): string
{
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - days)
  return localTodayIso(d)
}

/** Segunda-feira da semana civil local. */
export function mondayOfLocalWeek(ref = new Date()): Date
{
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate())
  const dow = d.getDay()
  const offset = dow === 0 ? -6 : 1 - dow
  d.setDate(d.getDate() + offset)
  return d
}

export function isoDaysFromNow(days: number, ref = new Date()): string
{
  const d = new Date(ref)
  d.setDate(d.getDate() + days)
  return localTodayIso(d)
}

/** Soma meses no calendário civil (parcelas de cartão). */
export function isoMonthsFrom(iso: string, months: number): string
{
  const parts = iso.slice(0, 10).split('-').map(Number)
  const y = parts[0] ?? 1970
  const m = parts[1] ?? 1
  const day = parts[2] ?? 1
  const d = new Date(y, m - 1 + months, 1)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(day, last))
  return localTodayIso(d)
}

export function startOfDay(d: Date): Date
{
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function formatDayPt(iso: string): string
{
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function currentMonthLabel(reference = new Date()): string
{
  return reference.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
}

/** Remove travessões de textos de interface. */
export function withoutEmDash(text: string): string
{
  return text
    .replace(/\s*—\s*/g, '. ')
    .replace(/\s*–\s*/g, ' a ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/** Domingo a sábado da semana civil local (7 datas ISO). */
export function currentWeekIsos(ref = new Date()): string[]
{
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate())
  const start = new Date(d)
  start.setDate(d.getDate() - d.getDay())
  return Array.from({ length: 7 }).map((_, i) =>
  {
    const day = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    return localTodayIso(day)
  })
}

/** Soma (ou subtrai) dias numa data YYYY-MM-DD, sem depender do fuso. */
export function addDaysIso(iso: string, days: number): string
{
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** 420 -> "7h", 450 -> "7h30" (frases do AXEL). */
export function horaCurtaPt(min: number): string
{
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`
}
