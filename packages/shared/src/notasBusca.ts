/** Busca local nas anotações: sem acento, sem caixa, fixadas primeiro. */
import { normalizeSearchText, searchQueryTokens } from './homeSearch'

export type NotaBuscavel = {
  id: number
  titulo: string | null
  conteudo: string
  fixado: number | boolean | null
}

export function notaFixada(n: Pick<NotaBuscavel, 'fixado'>): boolean
{
  return Boolean(n.fixado)
}

/** Filtra por título e conteúdo (todos os termos precisam aparecer) e põe as fixadas no topo, mantendo a ordem original dentro de cada grupo. */
export function filtrarNotas<T extends NotaBuscavel>(notas: T[], query: string): T[]
{
  const tokens = searchQueryTokens(query)
  const achadas = tokens.length === 0
    ? notas
    : notas.filter((n) =>
    {
      const blob = normalizeSearchText(`${n.titulo ?? ''} ${n.conteudo ?? ''}`)
      return tokens.every((t) => blob.includes(t))
    })
  return [...achadas.filter(notaFixada), ...achadas.filter((n) => !notaFixada(n))]
}
