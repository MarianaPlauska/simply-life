/**
 * Busca global unificada (Tarefas, Carteira, Anotações e Diário de Humor/Saúde).
 * Lógica pura local, sem rede e sem modelo.
 */
import { FINANCE_CATEGORY_LABELS, formatBRL, type FinanceTx } from './finance'
import { normalizeSearchText, searchQueryTokens } from './homeSearch'
import { moodLabel, type HumorRegistro } from './mood'
import type { MobileTask } from './tasks'

export type GlobalSearchKind = 'task' | 'finance' | 'note' | 'health'

export type GlobalSearchNote = {
  id: string
  titulo?: string | null
  conteudo: string
  updatedAt?: string | null
  fixado?: boolean
  /** "lista" abre em Checklists; o resto em Anotações */
  categoria?: string | null
}

export type GlobalSearchHit = {
  kind: GlobalSearchKind
  id: string
  title: string
  subtitle: string
  route: string
  score: number
}

function scoreFields(haystack: string, tokens: string[]): number
{
  const norm = normalizeSearchText(haystack)
  if (!norm || tokens.length === 0) return 0

  let score = 0
  const words = norm.split(/\s+/).filter(Boolean)
  for (const token of tokens)
  {
    if (norm.includes(token))
    {
      score += token.length >= 4 ? 14 : 10
      continue
    }
    if (words.some((w) => w.startsWith(token)))
    {
      score += 6
      continue
    }
    if (token.length >= 3 && words.some((w) => w.includes(token)))
    {
      score += 3
    }
  }
  return score
}

export function searchEverything(
  query: string,
  data: {
    tasks?: MobileTask[] | null
    finance?: FinanceTx[] | null
    notes?: GlobalSearchNote[] | null
    humor?: HumorRegistro[] | null
  },
  limit = 20,
): GlobalSearchHit[]
{
  const tokens = searchQueryTokens(query)
  if (tokens.length === 0) return []

  const hits: GlobalSearchHit[] = []

  for (const t of data.tasks ?? [])
  {
    const blob = [t.titulo, t.anotacao, t.checklist.map((c) => c.texto).join(' ')].join(' ')
    const score = scoreFields(blob, tokens)
    if (score <= 0) continue
    hits.push({
      kind: 'task',
      id: t.id,
      title: t.titulo,
      subtitle: t.status === 'done' ? 'Tarefa · concluída' : (t.dataVencimento ? `Tarefa · ${t.dataVencimento.slice(0, 10)}` : 'Tarefa'),
      route: `/task/${t.id}`,
      score,
    })
  }

  for (const tx of data.finance ?? [])
  {
    const cat = FINANCE_CATEGORY_LABELS[tx.categoria as keyof typeof FINANCE_CATEGORY_LABELS] ?? tx.categoria
    const blob = [tx.titulo, cat, tx.tipo, String(tx.valor), formatBRL(tx.valor), tx.divisao?.pessoa ?? ''].join(' ')
    const score = scoreFields(blob, tokens)
    if (score <= 0) continue
    hits.push({
      kind: 'finance',
      id: tx.id,
      title: tx.titulo,
      subtitle: `${tx.tipo === 'receita' ? 'Receita' : 'Gasto'} · ${formatBRL(tx.valor)} · ${cat}`,
      route: '/(tabs)/financeiro',
      score,
    })
  }

  for (const note of data.notes ?? [])
  {
    const title = (note.titulo || '').trim() || note.conteudo.split(/\r?\n/)[0]?.slice(0, 50) || 'Anotação'
    const base = scoreFields(`${title} ${note.conteudo}`, tokens)
    if (base <= 0) continue
    hits.push({
      kind: 'note',
      id: note.id,
      title,
      subtitle: note.fixado ? 'Anotação fixada' : 'Anotação',
      route: note.categoria === 'lista'
        ? `/diario?visao=checklists&nota=${encodeURIComponent(note.id)}`
        : `/diario?visao=anotacoes&nota=${encodeURIComponent(note.id)}`,
      // fixada sobe na frente das outras com o mesmo texto
      score: note.fixado ? base + 5 : base,
    })
  }

  for (const h of data.humor ?? [])
  {
    const note = (h.nota || '').trim()
    const label = moodLabel(h.humor)
    const score = scoreFields(`${label} ${note} ${h.data}`, tokens)
    if (score <= 0) continue
    hits.push({
      kind: 'health',
      id: String(h.id),
      title: note || `Humor ${label}`,
      subtitle: `Diário · ${String(h.data || '').slice(0, 10)}`,
      route: '/(tabs)/saude',
      score,
    })
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit)
}
