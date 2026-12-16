/**
 * Capacidade real do dia: cruza sono, humor, sinais físicos, fase do ciclo e carga
 * de agenda externa para proteger dias pesados sem quebrar o Elo. Lógica pura.
 */
import type { MobileTask } from './tasks'

export type DayCapacityLevel = 'normal' | 'atencao' | 'reduzida'

export type DayCapacityInput = {
  sonoHoras: number | null
  humor: number | null
  sinaisFortes: number
  janelaSensivelCiclo?: boolean
  minutosAgendaExterna?: number
}

export type DayCapacityResult = {
  nivel: DayCapacityLevel
  motivos: string[]
  resumoCurto: string
  limiteEssenciais: number
}

export function evaluateDayCapacity(input: DayCapacityInput): DayCapacityResult
{
  const motivos: string[] = []
  let peso = 0

  if (input.sonoHoras != null && input.sonoHoras > 0 && input.sonoHoras < 6)
  {
    const h = Number.isInteger(input.sonoHoras) ? `${input.sonoHoras}h` : `${String(input.sonoHoras).replace('.', ',')}h`
    motivos.push(`${h} de sono`)
    peso += input.sonoHoras < 5 ? 2 : 1.5
  }

  if (input.humor != null && input.humor <= 2)
  {
    motivos.push(input.humor === 1 ? 'humor muito baixo' : 'humor baixo')
    peso += 2
  }

  if (input.sinaisFortes > 0)
  {
    motivos.push(input.sinaisFortes === 1 ? '1 sinal forte no corpo' : `${input.sinaisFortes} sinais fortes no corpo`)
    peso += input.sinaisFortes >= 2 ? 2 : 1.5
  }

  if (input.janelaSensivelCiclo)
  {
    motivos.push('janela sensível do ciclo')
    peso += 1
  }

  if ((input.minutosAgendaExterna ?? 0) >= 240)
  {
    motivos.push('agenda cheia')
    peso += 1
  }

  const nivel: DayCapacityLevel = peso >= 2 ? 'reduzida' : peso >= 1 ? 'atencao' : 'normal'
  const limiteEssenciais = nivel === 'reduzida' ? 2 : nivel === 'atencao' ? 4 : 99

  let resumoCurto = ''
  if (nivel === 'reduzida')
  {
    resumoCurto = motivos.length
      ? `${motivos.slice(0, 2).join(' e ')} — hoje pede só o essencial.`
      : 'Pouca reserva hoje. Só o essencial.'
  }
  else if (nivel === 'atencao')
  {
    resumoCurto = motivos.length
      ? `${motivos[0]} — vá em ritmo leve.`
      : 'Ritmo leve recomendado hoje.'
  }

  return { nivel, motivos, resumoCurto, limiteEssenciais }
}

/**
 * Mantém concluídas e até `limit` tarefas abertas (com hora marcada ou prioridade alta primeiro).
 * Tarefas extras sem horário entram em `defer` para serem adiadas em 1 toque.
 */
export function pickTasksToDeferOnLowCapacity(
  tasksToday: MobileTask[],
  limit: number,
): { keep: MobileTask[]; defer: MobileTask[] }
{
  const cap = Math.max(1, limit)
  const done = tasksToday.filter((t) => t.status === 'done')
  const open = [...tasksToday.filter((t) => t.status !== 'done')].sort((a, b) =>
  {
    const aHasTime = a.horaMinutos != null ? 0 : 1
    const bHasTime = b.horaMinutos != null ? 0 : 1
    if (aHasTime !== bHasTime) return aHasTime - bHasTime
    if (a.prioridade !== b.prioridade) return a.prioridade - b.prioridade
    return (a.horaMinutos ?? 9999) - (b.horaMinutos ?? 9999)
  })

  const keepOpen = open.slice(0, cap)
  const defer = open.slice(cap).filter((t) => t.horaMinutos == null)
  const keepTimeExtra = open.slice(cap).filter((t) => t.horaMinutos != null)

  return {
    keep: [...done, ...keepOpen, ...keepTimeExtra],
    defer,
  }
}
