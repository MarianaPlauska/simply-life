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

/**
 * "Adiar" no aviso da tarefa: o mesmo aviso volta amanhã, na mesma hora.
 * Tarefa que vence até hoje (ou sem data) passa para amanhã; a que vence depois fica no dia dela.
 * Sem motivo: o motivo é pedido só no Adiar dentro do app.
 */
export function adiarParaAmanha(input: {
  hoje: string
  dataVencimento: string | null
  notas?: string | null
  /** "YYYY-MM-DDTHH:MM" do aviso que tocou (linha AVISO: da anotação) */
  avisoAt?: string | null
}): { dataVencimento: string; anotacao: string }
{
  const amanha = addDaysIso(input.hoje, 1)
  const atual = input.dataVencimento?.slice(0, 10) || null
  const move = !atual || atual <= input.hoje
  const dataVencimento = move ? amanha : input.dataVencimento!
  const base = (input.notas ?? '').trimEnd()
  let linhas = base ? base.split('\n') : []
  const at = input.avisoAt
  if (at && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(at))
  {
    const novo = `AVISO:${amanha}${at.slice(10)}`
    linhas = linhas.filter((l) => l.trim() !== `AVISO:${at}` && l.trim() !== novo)
    linhas.push(novo)
  }
  if (move) linhas.push(`Adiada em ${ddmm(input.hoje)} para ${ddmm(amanha)}.`)
  return { dataVencimento, anotacao: linhas.join('\n') }
}
