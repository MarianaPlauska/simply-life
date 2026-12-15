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

const UTC_MIDNIGHT_RE = /^(\d{4}-\d{2}-\d{2})[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00(?::?00)?)$/i
const NAIVE_DT_RE = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/

/**
 * Lê `data_vencimento` vindo do Postgres (`TIMESTAMPTZ` ou `YYYY-MM-DD`).
 * Datas gravadas sem hora viram `T00:00:00+00:00` no banco — sem este filtro,
 * em UTC-3 (Brasil) `new Date(...).getHours()` virava `21:00` fantasma.
 */
export function parseTaskDueTimestamp(raw: string | null | undefined): {
  dataVencimento: string | null
  horaMinutos: number | null
}
{
  if (!raw) return { dataVencimento: null, horaMinutos: null }
  const s = String(raw).trim()
  if (!s) return { dataVencimento: null, horaMinutos: null }

  if (/^\d{4}-\d{2}-\d{2}$/.test(s))
  {
    return { dataVencimento: s, horaMinutos: null }
  }

  const utcMid = UTC_MIDNIGHT_RE.exec(s)
  if (utcMid)
  {
    return { dataVencimento: utcMid[1]!, horaMinutos: null }
  }

  const naive = NAIVE_DT_RE.exec(s)
  if (naive)
  {
    const mins = Number(naive[2]) * 60 + Number(naive[3])
    return { dataVencimento: naive[1]!, horaMinutos: mins === 0 ? null : mins }
  }

  const d = new Date(s)
  if (Number.isNaN(d.getTime()))
  {
    return { dataVencimento: s.slice(0, 10), horaMinutos: null }
  }
  const mins = d.getHours() * 60 + d.getMinutes()
  return {
    dataVencimento: localTodayIso(d),
    horaMinutos: mins === 0 ? null : mins,
  }
}

/**
 * Formata `data_vencimento` para gravar no Postgres (`TIMESTAMPTZ`).
 * Sem hora: manda apenas `YYYY-MM-DD`. Com hora: inclui o offset local do aparelho
 * para o horário voltar idêntico no fuso do usuário.
 */
export function formatTaskDueTimestamp(dia: string | null, horaMinutos: number | null): string | null
{
  if (!dia || horaMinutos == null) return dia
  const h = Math.floor(horaMinutos / 60)
  const m = horaMinutos % 60
  const [y, mo, d] = dia.slice(0, 10).split('-').map(Number)
  const local = new Date(y, (mo ?? 1) - 1, d ?? 1, h, m, 0)
  const offsetMin = -local.getTimezoneOffset()
  const sign = offsetMin >= 0 ? '+' : '-'
  const absOff = Math.abs(offsetMin)
  const offH = String(Math.floor(absOff / 60)).padStart(2, '0')
  const offM = String(absOff % 60).padStart(2, '0')
  return `${dia.slice(0, 10)}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00${sign}${offH}:${offM}`
}

