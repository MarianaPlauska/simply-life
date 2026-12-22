import { addDaysIso } from './dates'
import type { MedicamentoDoseLog } from './medicamentos'

export type DiaDeDoses = {
  dia: string
  esperadas: number
  tomadas: number
  puladas: number
  /** esperadas que não foram tomadas nem puladas; null quando o dia não tem nenhum registro */
  esquecidas: number | null
}

/**
 * Últimos dias de doses fixas (sem hoje, que ainda está correndo).
 * Dia sem nenhum registro fica como "sem registro", para não acusar esquecimento que pode não ter havido.
 */
export function historicoDeDoses(
  medIds: number[],
  logsByDay: Record<string, MedicamentoDoseLog[]>,
  hoje: string,
  dias = 7,
): DiaDeDoses[]
{
  const ids = new Set(medIds)
  const out: DiaDeDoses[] = []
  for (let i = dias; i >= 1; i -= 1)
  {
    const dia = addDaysIso(hoje, -i)
    const logs = (logsByDay[dia] ?? []).filter((l) => ids.has(l.medId))
    const tomadas = new Set(logs.filter((l) => l.status === 'tomado').map((l) => l.medId)).size
    const puladas = new Set(logs.filter((l) => l.status === 'pulado').map((l) => l.medId)).size
    const esperadas = ids.size
    out.push({
      dia,
      esperadas,
      tomadas,
      puladas,
      esquecidas: logs.length ? Math.max(0, esperadas - tomadas - puladas) : null,
    })
  }
  return out
}

export function resumoDoHistorico(h: DiaDeDoses[]): { tomadas: number; esperadas: number; esquecidas: number }
{
  const comRegistro = h.filter((d) => d.esquecidas != null)
  return {
    tomadas: comRegistro.reduce((a, d) => a + d.tomadas, 0),
    esperadas: comRegistro.reduce((a, d) => a + d.esperadas - d.puladas, 0),
    esquecidas: comRegistro.reduce((a, d) => a + (d.esquecidas ?? 0), 0),
  }
}
