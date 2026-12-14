import { metaDaTarefa } from '../taskOccurrence'
import type { MobileTask } from '../tasks'

/**
 * Contrato de entrada para qualquer app parceiro (Orbis e os próximos).
 * O servidor lê isso em api/_lib/entradaExterna.js, sem modelo.
 */
export type EntradaExterna = {
  /** Identificador do app de origem: minúsculas, números, - ou _. Ex.: "orbis". */
  source: string
  /** Id estável no app de origem. Mesmo valor, mesma tarefa: não duplica. */
  external_ref?: string
  title: string
  content?: string
  priority?: 'alta' | 'media' | 'baixa' | 1 | 2 | 3
  /** YYYY-MM-DD ou ISO com hora. Vence a data escrita no texto. */
  due_at?: string
  /** Link do item no app de origem. Vira contexto da tarefa. */
  url?: string
  /** Minutos estimados. Vira timer na lista do dia. */
  duration_min?: number
}

export type Parceiro = { source: string; nome: string }

/** Origens que o app já conhece pelo nome. Outras aparecem pelo próprio source. */
export const PARCEIROS: Parceiro[] = [
  { source: 'orbis', nome: 'Orbis' },
]

/** Origens internas: não contam como app de fora. */
const INTERNAS = new Set(['mobile', 'manual', 'web', 'axel', 'demo', 'local'])

const SLUG = /^[a-z0-9][a-z0-9_-]{1,31}$/

/** Normaliza o source. Nulo quando não serve de identificador. */
export function slugOrigem(raw: unknown): string | null
{
  if (typeof raw !== 'string') return null
  const s = raw.trim().toLowerCase().replace(/\s+/g, '-')
  return SLUG.test(s) ? s : null
}

export function nomeDaOrigem(source: string): string
{
  const conhecido = PARCEIROS.find((p) => p.source === source)
  if (conhecido) return conhecido.nome
  if (source === 'gmail' || source.startsWith('gmail')) return 'Gmail'
  return source.charAt(0).toUpperCase() + source.slice(1)
}

export function origemExterna(task: Pick<MobileTask, 'origem'>): string | null
{
  const s = slugOrigem(task.origem)
  if (!s || INTERNAS.has(s)) return null
  return s
}

export type ResumoDaOrigem = {
  source: string
  nome: string
  abertas: number
  atrasadas: number
  /** Minutos das tarefas abertas que caem hoje. Sem estimativa conta 30. */
  minutosHoje: number
}

/** Quanto cada app de fora está pondo no dia. Entra na mesma conta de carga. */
export function resumoPorOrigem(tasks: MobileTask[], hoje: string): ResumoDaOrigem[]
{
  const mapa = new Map<string, ResumoDaOrigem>()
  for (const t of tasks)
  {
    const source = origemExterna(t)
    if (!source || t.status === 'done') continue
    const r = mapa.get(source) ?? { source, nome: nomeDaOrigem(source), abertas: 0, atrasadas: 0, minutosHoje: 0 }
    r.abertas += 1
    const due = t.dataVencimento?.slice(0, 10) ?? null
    if (due && due < hoje) r.atrasadas += 1
    if (due === hoje)
    {
      const dur = metaDaTarefa(t.anotacao).durationMin
      r.minutosHoje += dur ?? (t.estimativaMinutos > 0 ? t.estimativaMinutos : 30)
    }
    mapa.set(source, r)
  }
  return [...mapa.values()].sort((a, b) => b.abertas - a.abertas || a.source.localeCompare(b.source))
}

export type CargaDaSemana = 'Tranquila' | 'Pede atenção' | 'Pesada'

/** A mesma conta da tela Relatórios: atrasadas, humor médio e abertas. */
export function cargaDaSemana(
  tasks: Pick<MobileTask, 'status' | 'dataVencimento'>[],
  humores: number[],
  hoje: string,
): { pontos: number; rotulo: CargaDaSemana }
{
  const abertas = tasks.filter((t) => t.status !== 'done')
  const atrasadas = abertas.filter((t) => t.dataVencimento && t.dataVencimento.slice(0, 10) < hoje).length
  const media = humores.length ? Math.round((humores.reduce((s, h) => s + h, 0) / humores.length) * 10) / 10 : null
  const pontos = (atrasadas >= 3 ? 1 : 0) + (media != null && media <= 2 ? 1 : 0) + (abertas.length > 12 ? 1 : 0)
  return { pontos, rotulo: pontos >= 2 ? 'Pesada' : pontos === 1 ? 'Pede atenção' : 'Tranquila' }
}
