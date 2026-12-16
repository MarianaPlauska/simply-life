/**
 * Resumo para consulta médica (últimos 30 dias, 1 página):
 * adesão medicamentosa, sono, humor, sinais físicos, ciclo (se opt-in) e correlações.
 * Lógica pura; apenas registros pessoais, nunca diagnóstico.
 */
import type { CycleEntry } from './cycleTracker'
import { CYCLE_PHASE_LABELS, computeCycleStats } from './cycleTracker'
import { summarizeSignalsPeriod, type SignalsByDay } from './healthSignals'
import type { LifePattern } from './lifePatterns'
import type { Medicamento, MedicamentoDoseLog } from './medicamentos'
import { fixedMeds, formatMedMinutes, sosMeds } from './medicamentos'
import { moodLabel, type HumorRegistro } from './mood'

export type HealthConsultationInput = {
  fromIso: string
  toIso: string
  nome?: string | null
  medicamentos: Medicamento[]
  medLogsByDay: Record<string, MedicamentoDoseLog[]>
  sleepHours: Record<string, number>
  humor: HumorRegistro[]
  signalsByDay: SignalsByDay
  cycleEnabled?: boolean
  cycleEntries?: CycleEntry[]
  patterns?: LifePattern[]
}

export type HealthConsultationSummary = {
  fromIso: string
  toIso: string
  meds: {
    nome: string
    horario: string
    regime: 'fixo' | 'sos'
    tomadas: number
    puladas: number
    horarioMedio: string | null
  }[]
  sono: { dias: number; mediaHoras: number | null; noitesCurtas: number }
  humor: { dias: number; media: number | null; distribuicao: { label: string; dias: number }[] }
  sinais: { label: string; dias: number; fortes: number }[]
  ciclo: { ativo: boolean; faseLabel: string | null; cicloMedioDias: number | null; ultimoInicio: string | null }
  padroes: string[]
}

function esc(s: string): string
{
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function brDate(iso: string): string
{
  const [y, m, d] = iso.slice(0, 10).split('-')
  return y && m && d ? `${d}/${m}/${y}` : iso
}

export function buildHealthConsultationSummary(input: HealthConsultationInput): HealthConsultationSummary
{
  const { fromIso, toIso } = input
  const inRange = (d: string) =>
  {
    const k = d.slice(0, 10)
    return k >= fromIso && k <= toIso
  }

  const fixed = fixedMeds(input.medicamentos)
  const sos = sosMeds(input.medicamentos)
  const medsAll = [...fixed, ...sos]

  const medsSummary = medsAll.map((med) =>
  {
    let tomadas = 0
    let puladas = 0
    const mins: number[] = []
    for (const [day, list] of Object.entries(input.medLogsByDay))
    {
      if (!inRange(day)) continue
      for (const l of list)
      {
        if (l.medId !== med.id) continue
        if (l.status === 'tomado')
        {
          tomadas += 1
          if (l.tomadoEmMinutos != null) mins.push(l.tomadoEmMinutos)
        }
        else if (l.status === 'pulado')
        {
          puladas += 1
        }
      }
    }
    const avgMin = mins.length > 0 ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : null
    return {
      nome: med.nome,
      horario: med.regime === 'sos' ? 'SOS' : med.horario,
      regime: (med.regime === 'sos' ? 'sos' : 'fixo') as 'fixo' | 'sos',
      tomadas,
      puladas,
      horarioMedio: avgMin != null ? formatMedMinutes(avgMin) : null,
    }
  })

  const sleepVals = Object.entries(input.sleepHours)
    .filter(([d, h]) => inRange(d) && h > 0)
    .map(([, h]) => h)
  const sono = {
    dias: sleepVals.length,
    mediaHoras: sleepVals.length > 0 ? Math.round((sleepVals.reduce((a, b) => a + b, 0) / sleepVals.length) * 10) / 10 : null,
    noitesCurtas: sleepVals.filter((h) => h < 6).length,
  }

  const moodByDay = new Map<string, number>()
  for (const h of input.humor)
  {
    const d = (h.data || '').slice(0, 10)
    if (!inRange(d)) continue
    moodByDay.set(d, h.humor)
  }
  const moodVals = [...moodByDay.values()]
  const humor = {
    dias: moodVals.length,
    media: moodVals.length > 0 ? Math.round((moodVals.reduce((a, b) => a + b, 0) / moodVals.length) * 10) / 10 : null,
    distribuicao: [5, 4, 3, 2, 1]
      .map((v) => ({ label: moodLabel(v), dias: moodVals.filter((x) => x === v).length }))
      .filter((x) => x.dias > 0),
  }

  const sinais = summarizeSignalsPeriod(input.signalsByDay, fromIso, toIso)
    .map(({ label, dias, fortes }) => ({ label, dias, fortes }))

  const cycleStats = input.cycleEnabled && (input.cycleEntries?.length ?? 0) > 0
    ? computeCycleStats(input.cycleEntries!, toIso)
    : null

  return {
    fromIso,
    toIso,
    meds: medsSummary,
    sono,
    humor,
    sinais,
    ciclo: {
      ativo: Boolean(input.cycleEnabled && cycleStats?.ultimoInicio),
      faseLabel: cycleStats?.fase ? CYCLE_PHASE_LABELS[cycleStats.fase] : null,
      cicloMedioDias: cycleStats?.ultimoInicio ? cycleStats.cicloMedioDias : null,
      ultimoInicio: cycleStats?.ultimoInicio ?? null,
    },
    padroes: (input.patterns ?? []).slice(0, 4).map((p) => p.text),
  }
}

export function buildHealthConsultationText(input: HealthConsultationInput): string
{
  const s = buildHealthConsultationSummary(input)
  const lines: string[] = [
    `Resumo para consulta (${brDate(s.fromIso)} a ${brDate(s.toIso)})`,
    'Registro pessoal organizado pelo paciente. Não substitui avaliação clínica.',
    '',
  ]

  lines.push('Medicamentos:')
  if (s.meds.length === 0) lines.push('- Nenhum cadastrado.')
  else
  {
    for (const m of s.meds)
    {
      const hor = m.horarioMedio ? ` · média real ${m.horarioMedio}` : ''
      lines.push(`- ${m.nome} (${m.horario}): ${m.tomadas} tomadas, ${m.puladas} puladas${hor}`)
    }
  }

  lines.push('')
  lines.push(`Sono: ${s.sono.dias} noites · média ${s.sono.mediaHoras != null ? `${s.sono.mediaHoras}h` : '--'} · abaixo de 6h: ${s.sono.noitesCurtas}`)
  lines.push(`Humor: ${s.humor.dias} dias · média ${s.humor.media != null ? `${s.humor.media}/5` : '--'}`)

  if (s.sinais.length > 0)
  {
    lines.push('')
    lines.push('Sinais físicos observados:')
    for (const sg of s.sinais) lines.push(`- ${sg.label}: ${sg.dias} dias (${sg.fortes} fortes)`)
  }

  if (s.ciclo.ativo)
  {
    lines.push('')
    lines.push(`Ciclo: último início ${s.ciclo.ultimoInicio ? brDate(s.ciclo.ultimoInicio) : '--'} · média ${s.ciclo.cicloMedioDias ?? '--'} dias · fase atual ${s.ciclo.faseLabel ?? '--'}`)
  }

  if (s.padroes.length > 0)
  {
    lines.push('')
    lines.push('Correlações nos registros:')
    for (const p of s.padroes) lines.push(`- ${p}`)
  }

  return lines.join('\n')
}

export function buildHealthConsultationHtml(input: HealthConsultationInput): string
{
  const s = buildHealthConsultationSummary(input)
  const medRows = s.meds.length
    ? s.meds.map((m) => `<tr><td>${esc(m.nome)}</td><td>${esc(m.horario)}</td><td>${m.tomadas}</td><td>${m.puladas}</td><td>${esc(m.horarioMedio ?? '--')}</td></tr>`).join('')
    : '<tr><td colspan="5">Nenhum medicamento cadastrado.</td></tr>'

  const signalRows = s.sinais.length
    ? s.sinais.map((sg) => `<li>${esc(sg.label)}: ${sg.dias} dia(s) (${sg.fortes} forte(s))</li>`).join('')
    : '<li>Nenhum sinal físico marcado no período.</li>'

  const patternRows = s.padroes.length
    ? `<h2>Correlações observadas</h2><ul>${s.padroes.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>`
    : ''

  const cycleBlock = s.ciclo.ativo
    ? `<p><strong>Ciclo:</strong> último início em ${esc(s.ciclo.ultimoInicio ? brDate(s.ciclo.ultimoInicio) : '--')} · média de ${s.ciclo.cicloMedioDias ?? '--'} dias · fase atual: ${esc(s.ciclo.faseLabel ?? '--')}</p>`
    : ''

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Resumo de Saúde · SunFy</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0B252A; margin: 28px; line-height: 1.45; font-size: 13px; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #425E64; font-size: 12px; margin-bottom: 18px; border-bottom: 1px solid #D7E2E4; padding-bottom: 10px; }
  h2 { font-size: 14px; margin: 16px 0 6px; border-top: 1px solid #D7E2E4; padding-top: 10px; }
  table { width: 100%; border-collapse: collapse; margin-top: 6px; }
  th, td { text-align: left; padding: 6px 4px; border-bottom: 1px solid #E8EFEF; font-variant-numeric: tabular-nums; }
  th { color: #425E64; font-weight: 600; font-size: 12px; }
  ul { margin: 4px 0 0 18px; padding: 0; }
  .grid { display: flex; gap: 24px; flex-wrap: wrap; }
  .stat { min-width: 160px; }
  .num { font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .foot { margin-top: 22px; font-size: 11px; color: #6A848A; border-top: 1px solid #D7E2E4; padding-top: 8px; }
</style>
</head>
<body>
  <h1>Resumo de acompanhamento diário${input.nome ? ` · ${esc(input.nome)}` : ''}</h1>
  <div class="meta">Período: ${esc(brDate(s.fromIso))} a ${esc(brDate(s.toIso))} · Registro pessoal para apoio em consulta</div>

  <div class="grid">
    <div class="stat"><div>Sono (${s.sono.dias} noites)</div><div class="num">${s.sono.mediaHoras != null ? `${String(s.sono.mediaHoras).replace('.', ',')} h` : '--'}</div><div>Abaixo de 6h: ${s.sono.noitesCurtas} noite(s)</div></div>
    <div class="stat"><div>Humor (${s.humor.dias} dias)</div><div class="num">${s.humor.media != null ? `${String(s.humor.media).replace('.', ',')}/5` : '--'}</div><div>${esc(s.humor.distribuicao.map((d) => `${d.label}: ${d.dias}`).join(' · ') || 'Sem registros')}</div></div>
  </div>

  <h2>Medicação no período</h2>
  <table>
    <thead><tr><th>Medicamento</th><th>Previsto</th><th>Tomadas</th><th>Puladas</th><th>Hora média real</th></tr></thead>
    <tbody>${medRows}</tbody>
  </table>

  <h2>Sinais físicos</h2>
  <ul>${signalRows}</ul>
  ${cycleBlock}
  ${patternRows}

  <div class="foot">Relatório gerado pelo paciente no SunFy. Consolida anotações próprias do período e não constitui diagnóstico clínico.</div>
</body>
</html>`
}
