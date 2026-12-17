import { addDaysIso } from './dates'

export const MOTIVOS_ADIAR = ['Sem tempo', 'Sem energia', 'Falta algo', 'Não é prioridade agora'] as const

/** Sem data escolhida, a tarefa volta a aparecer depois deste tanto de dias. */
export const DIAS_ADIAR_SEM_DATA = 2

function ddmm(iso: string): string
{
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

/**
 * Adia com motivo. Motivo é obrigatório; a data, se vier, tem de ser depois de hoje.
 * A justificativa fica numa linha das notas, para a pessoa ver o histórico.
 */
export function adiarTarefa(input: {
  hoje: string
  motivo: string
  data?: string | null
  notas?: string | null
}): { ok: true; dataVencimento: string; anotacao: string } | { ok: false; erro: string }
{
  const motivo = input.motivo.replace(/\s+/g, ' ').trim()
  if (!motivo) return { ok: false, erro: 'Diga por que vai adiar.' }
  const data = input.data?.trim() || null
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, erro: 'Data inválida.' }
  if (data && data <= input.hoje) return { ok: false, erro: 'Escolha um dia depois de hoje.' }
  const dataVencimento = data ?? addDaysIso(input.hoje, DIAS_ADIAR_SEM_DATA)
  const linha = `Adiada em ${ddmm(input.hoje)} para ${ddmm(dataVencimento)}: ${motivo.replace(/[.!]+$/, '')}.`
  const notas = (input.notas ?? '').trimEnd()
  return { ok: true, dataVencimento, anotacao: notas ? `${notas}\n${linha}` : linha }
}
