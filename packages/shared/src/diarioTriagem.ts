import { addDaysIso } from './dates'

/**
 * Triagem do Diário (IA opcional, sob demanda): o app manda o texto do dia e um resumo
 * mínimo da carga do Kanban; o servidor devolve tarefas e gastos sugeridos. Aqui fica a
 * parte determinística: montar o resumo (só contagens, nenhum título) e validar a resposta
 * antes de mostrar para revisão. Nada é gravado sem a pessoa confirmar.
 */

export type CargaKanban = {
  /** tarefas abertas por dia de vencimento, de hoje em diante */
  porDia: Record<string, number>
  atrasadas: number
  semData: number
}

export type TarefaSugerida = {
  titulo: string
  dataSugerida: string | null
  coluna: 'todo' | 'doing'
  justificativaCurta: string
}

export type GastoSugerido = {
  descricao: string
  valorCentavos: number
  categoria: string
  data: string
}

export type TriagemDoDiario = { tarefas: TarefaSugerida[]; gastos: GastoSugerido[] }

export const TRIAGEM_CATEGORIAS = ['habitacao', 'alimentacao', 'transporte', 'lazer', 'saude', 'educacao', 'compras', 'outros'] as const

const MAX_ITENS = 15
/** R$ 1 milhão: acima disso é erro de leitura */
const MAX_CENTAVOS = 100_000_000
const ISO_RE = /^\d{4}-\d{2}-\d{2}$/

export function isoValido(s: unknown): s is string
{
  if (typeof s !== 'string' || !ISO_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y!, m! - 1, d!))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m! - 1 && dt.getUTCDate() === d
}

/** Só contagens por data, para a IA equilibrar a semana sem ver o conteúdo das tarefas. */
export function cargaDoKanban(
  tasks: { dataVencimento: string | null; status: string }[],
  hoje: string,
  dias = 14,
): CargaKanban
{
  const fim = addDaysIso(hoje, dias)
  const porDia: Record<string, number> = {}
  let atrasadas = 0
  let semData = 0
  for (const t of tasks)
  {
    if (t.status === 'done') continue
    const d = t.dataVencimento?.slice(0, 10) ?? null
    if (!d || !isoValido(d)) semData++
    else if (d < hoje) atrasadas++
    else if (d < fim) porDia[d] = (porDia[d] ?? 0) + 1
  }
  return { porDia, atrasadas, semData }
}

function texto(v: unknown, max: number): string
{
  return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : ''
}

/** Valida a resposta da IA: descarta item malformado, nunca inventa valor. */
export function normalizarTriagem(raw: unknown, hoje: string): TriagemDoDiario
{
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const tarefas: TarefaSugerida[] = []
  const gastos: GastoSugerido[] = []

  for (const t of Array.isArray(obj.tarefas) ? obj.tarefas : [])
  {
    if (!t || typeof t !== 'object') continue
    const r = t as Record<string, unknown>
    const titulo = texto(r.titulo, 120)
    if (!titulo) continue
    const data = isoValido(r.dataSugerida) && r.dataSugerida >= hoje ? r.dataSugerida : null
    tarefas.push({
      titulo,
      dataSugerida: data,
      coluna: r.coluna === 'doing' || r.coluna === 'fazendo' ? 'doing' : 'todo',
      justificativaCurta: texto(r.justificativaCurta, 140),
    })
    if (tarefas.length >= MAX_ITENS) break
  }

  for (const g of Array.isArray(obj.gastos) ? obj.gastos : [])
  {
    if (!g || typeof g !== 'object') continue
    const r = g as Record<string, unknown>
    const descricao = texto(r.descricao, 80)
    const v = r.valorCentavos
    if (!descricao || typeof v !== 'number' || !Number.isInteger(v) || v <= 0 || v > MAX_CENTAVOS) continue
    const cat = typeof r.categoria === 'string' ? r.categoria.toLowerCase() : ''
    gastos.push({
      descricao,
      valorCentavos: v,
      categoria: (TRIAGEM_CATEGORIAS as readonly string[]).includes(cat) ? cat : 'outros',
      // gasto é do que já aconteceu: data futura ou inválida vira hoje
      data: isoValido(r.data) && r.data <= hoje ? r.data : hoje,
    })
    if (gastos.length >= MAX_ITENS) break
  }

  return { tarefas, gastos }
}
