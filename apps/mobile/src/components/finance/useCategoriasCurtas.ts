import { useMemo, useState } from 'react'
import { useDataStore } from '../../store/dataStore'

/** Quantas categorias aparecem antes do "Ver mais". */
export const CATEGORIAS_VISIVEIS = 6

/**
 * Lista curta de categorias: as mais usadas nos lançamentos primeiro, a escolhida
 * sempre à vista, e o resto atrás de "Ver mais" (antes vinham todas numa faixa sem fim).
 */
export function useCategoriasCurtas(ids: string[], selecionada?: string | null)
{
  const finance = useDataStore((s) => s.finance)
  const [aberto, setAberto] = useState(false)

  const ordenadas = useMemo(() =>
  {
    const uso = new Map<string, number>()
    for (const tx of finance) uso.set(String(tx.categoria), (uso.get(String(tx.categoria)) ?? 0) + 1)
    // mesma contagem: mantém a ordem original (a da pessoa nas Categorias)
    return ids
      .map((id, i) => ({ id, i, n: uso.get(id) ?? 0 }))
      .sort((a, b) => b.n - a.n || a.i - b.i)
      .map((x) => x.id)
  }, [ids, finance])

  const curtas = ordenadas.slice(0, CATEGORIAS_VISIVEIS)
  if (selecionada && ordenadas.includes(selecionada) && !curtas.includes(selecionada)) curtas.push(selecionada)

  return {
    visiveis: aberto ? ordenadas : curtas,
    escondidas: ordenadas.length - curtas.length,
    aberto,
    alternar: () => setAberto((v) => !v),
  }
}
