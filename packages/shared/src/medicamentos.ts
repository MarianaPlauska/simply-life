/** Medicamentos - tipos compartilhados web/mobile */

export type MedRegime = 'fixo' | 'sos'

export interface Medicamento
{
  id: number
  nome: string
  horario: string
  tomado: boolean
  regime?: MedRegime
  estoqueAtual?: number | null
  unidadesPorDose?: number
  custoCaixa?: number | null
  alertaDias?: number
}

export type MedicamentoDoseStatus = 'tomado' | 'pulado'

export interface MedicamentoDoseLog
{
  medId: number
  data: string
  status: MedicamentoDoseStatus
  tomadoEmMinutos: number | null
}

export type MedRefillAlert = {
  med: Medicamento
  diasRestantes: number
  custoPrevisto: number
  tarefaTitulo: string
}

export function demoMedicamentos(): Medicamento[]
{
  return [
    { id: 1, nome: 'Xarope de exemplo', horario: '09:40', tomado: true },
    { id: 2, nome: 'Comprimido modelo', horario: '14:20', tomado: false },
    { id: 3, nome: 'Spray de demonstração', horario: '19:05', tomado: false },
  ]
}

export function fixedMeds(meds: Medicamento[]): Medicamento[]
{
  return meds.filter((m) => m.regime !== 'sos')
}

export function sosMeds(meds: Medicamento[]): Medicamento[]
{
  return meds.filter((m) => m.regime === 'sos')
}

export function medsTakenCount(meds: Medicamento[]): number
{
  return meds.filter((m) => m.regime !== 'sos' && m.tomado).length
}

export function medsWeekAdherencePct(
  medCount: number,
  takenDayKeys: string[],
  days = 7,
): number
{
  if (medCount <= 0)
  {
    return 0
  }
  const expected = medCount * days
  const unique = new Set(takenDayKeys)
  return Math.min(100, Math.round((unique.size / expected) * 100))
}

export function formatMedMinutes(min: number): string
{
  const safe = Math.max(0, Math.min(23 * 60 + 59, Math.round(min)))
  const h = Math.floor(safe / 60)
  const m = safe % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function medDayState(
  med: Medicamento,
  logs: MedicamentoDoseLog[],
  dayIso: string,
): { status: 'pendente' | 'tomado' | 'pulado'; tomadoEmMinutos: number | null }
{
  const log = logs.find((l) => l.medId === med.id && l.data.slice(0, 10) === dayIso.slice(0, 10))
  if (log)
  {
    return { status: log.status, tomadoEmMinutos: log.tomadoEmMinutos }
  }
  return { status: med.tomado ? 'tomado' : 'pendente', tomadoEmMinutos: null }
}

function medKey(nome: string): string
{
  return nome.trim().toLowerCase()
}

function dailyUnitsForMed(med: Medicamento, allFixed: Medicamento[]): number
{
  const key = medKey(med.nome)
  const sameName = allFixed.filter((m) => medKey(m.nome) === key)
  const dosesDia = Math.max(1, sameName.length)
  const perDose = Math.max(1, Number(med.unidadesPorDose) || 1)
  return dosesDia * perDose
}

export function medsRefillAlerts(meds: Medicamento[]): MedRefillAlert[]
{
  const fixed = fixedMeds(meds)
  const seen = new Set<string>()
  const out: MedRefillAlert[] = []

  for (const med of fixed)
  {
    if (med.estoqueAtual == null || !Number.isFinite(med.estoqueAtual)) continue
    const key = medKey(med.nome)
    if (seen.has(key)) continue
    seen.add(key)

    const consumoDia = dailyUnitsForMed(med, fixed)
    const diasRestantes = Math.max(0, Math.floor(Math.max(0, med.estoqueAtual) / consumoDia))
    const limite = Math.max(1, med.alertaDias ?? 5)
    if (diasRestantes > limite) continue

    out.push({
      med,
      diasRestantes,
      custoPrevisto: med.custoCaixa != null && med.custoCaixa > 0 ? Math.round(med.custoCaixa * 100) / 100 : 0,
      tarefaTitulo: `Comprar ${med.nome.trim()}`,
    })
  }

  return out.sort((a, b) => a.diasRestantes - b.diasRestantes)
}

export function medsCommittedMonthCost(meds: Medicamento[], daysLeftInMonth: number): number
{
  const fixed = fixedMeds(meds)
  const seen = new Set<string>()
  const horizon = Math.max(1, Math.round(daysLeftInMonth))
  let total = 0

  for (const med of fixed)
  {
    if (med.estoqueAtual == null || !Number.isFinite(med.estoqueAtual)) continue
    if (!(med.custoCaixa && med.custoCaixa > 0)) continue
    const key = medKey(med.nome)
    if (seen.has(key)) continue
    seen.add(key)

    const consumoDia = dailyUnitsForMed(med, fixed)
    const diasRestantes = Math.max(0, Math.floor(Math.max(0, med.estoqueAtual) / consumoDia))
    if (diasRestantes <= horizon) total += med.custoCaixa
  }

  return Math.round(total * 100) / 100
}

