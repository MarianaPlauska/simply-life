

export type CarePace = 'calm' | 'balanced' | 'direct'

export const CARE_PACE_OPTIONS: {
  id: CarePace
  label: string
  hint: string
}[] = [
  {
    id: 'calm',
    label: 'Calmo',
    hint: 'Menos texto, um passo de cada vez. Indicado se o dia pesa com facilidade.',
  },
  {
    id: 'balanced',
    label: 'Equilibrado',
    hint: 'Clareza sem pressa. O padrão do aplicativo.',
  },
  {
    id: 'direct',
    label: 'Objetivo',
    hint: 'Frases curtas e o próximo compromisso primeiro.',
  },
]

/** Teto de avisos no celular. Opt-in: o padrão do setup é silêncio. */
export type NotifyCadence = 'off' | 'once' | 'batch3'

export type GamificationMode = 'calm' | 'rpg'

export const GAMIFICATION_MODE_OPTIONS: {
  id: GamificationMode
  label: string
  hint: string
}[] = [
  {
    id: 'calm',
    label: 'Discreto',
    hint: 'XP e elo ficam em segundo plano. Sem elementos de jogo na tela inicial.',
  },
  {
    id: 'rpg',
    label: 'Aventura',
    hint: 'O AXEL ganha um palco, energia e um baú. Nada disso tira o que você já ganhou. Dá para desligar depois.',
  },
]

export const NOTIFY_CADENCE_OPTIONS: {
  id: NotifyCadence
  label: string
  hint: string
}[] = [
  {
    id: 'off',
    label: 'Só no aplicativo',
    hint: 'Nenhum alerta no celular. Você abre quando quiser. O ritmo mais calmo.',
  },
  {
    id: 'once',
    label: 'Um aviso por dia',
    hint: 'De manhã, com o que é seu no dia (ou à noite, se o dia estiver vazio). Segunda vem o resumo da semana.',
  },
  {
    id: 'batch3',
    label: 'Três avisos no dia',
    hint: 'Sempre às 9h, 15h e 21h: o dia, o que ficou e o amanhã. Horário fixo deixa o celular mais previsível. Sem nada seu, fica quieto.',
  },
]

export function parseNotifyCadence(value: unknown): NotifyCadence | null
{
  if (value === 'off' || value === 'once' || value === 'batch3')
  {
    return value
  }
  return null
}
