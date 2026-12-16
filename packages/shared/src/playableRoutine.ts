/**
 * Player sequencial de rotina (estilo Routinery, plano e sem culpa):
 * um passo por vez com duração e hora estimada de término ao vivo.
 */

export type PlayableRoutineStep = {
  id: string
  titulo: string
  minutos: number
}

export type PlayableRoutine = {
  id: string
  titulo: string
  passos: PlayableRoutineStep[]
}

export const DEFAULT_PLAYABLE_ROUTINES: PlayableRoutine[] = [
  {
    id: 'manha',
    titulo: 'Começar a manhã',
    passos: [
      { id: 'm1', titulo: 'Beber um copo de água', minutos: 2 },
      { id: 'm2', titulo: 'Tomar medicação do dia', minutos: 3 },
      { id: 'm3', titulo: 'Higiene e trocar de roupa', minutos: 10 },
      { id: 'm4', titulo: 'Café da manhã simples', minutos: 15 },
    ],
  },
  {
    id: 'noite',
    titulo: 'Desacelerar à noite',
    passos: [
      { id: 'n1', titulo: 'Separar o essencial de amanhã', minutos: 5 },
      { id: 'n2', titulo: 'Colocar celular para carregar fora da cama', minutos: 2 },
      { id: 'n3', titulo: 'Banho ou higiene noturna', minutos: 12 },
    ],
  },
]

export function routineTotalMinutes(passos: Pick<PlayableRoutineStep, 'minutos'>[]): number
{
  return passos.reduce((acc, s) => acc + Math.max(1, Math.round(s.minutos || 1)), 0)
}

export function estimatedFinishHHMM(now: Date, remainingSeconds: number): string
{
  const target = new Date(now.getTime() + Math.max(0, Math.round(remainingSeconds)) * 1000)
  const hh = String(target.getHours()).padStart(2, '0')
  const mm = String(target.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}
