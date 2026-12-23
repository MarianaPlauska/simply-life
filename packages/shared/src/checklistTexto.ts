/**
 * Checklist guardada como texto na anotação (`- [ ] item` / `- [x] item`), o mesmo
 * formato que o app já grava em `anotacoes.conteudo`. Linha que não é item fica como está.
 */
export type ChecklistItem = { indice: number; texto: string; feito: boolean }

const ITEM_RE = /^\s*[-*]\s*\[( |x|X)\]\s?(.*)$/

function linhas(texto: string): string[]
{
  return (texto ?? '').replace(/\r\n/g, '\n').split('\n')
}

export function itensDaChecklist(texto: string): ChecklistItem[]
{
  const out: ChecklistItem[] = []
  linhas(texto).forEach((linha, indice) =>
  {
    const m = linha.match(ITEM_RE)
    if (!m) return
    const t = (m[2] ?? '').trim()
    if (t) out.push({ indice, texto: t, feito: m[1] !== ' ' })
  })
  return out
}

/** Marca ou desmarca o item da linha `indice`. */
export function alternarItem(texto: string, indice: number): string
{
  const ls = linhas(texto)
  const m = ls[indice]?.match(ITEM_RE)
  if (!m) return texto
  ls[indice] = `- [${m[1] === ' ' ? 'x' : ' '}] ${(m[2] ?? '').trim()}`
  return ls.join('\n')
}

/** Lista reutilizável: tudo volta a ficar por fazer. */
export function desmarcarTudo(texto: string): string
{
  return linhas(texto)
    .map((l) =>
    {
      const m = l.match(ITEM_RE)
      return m ? `- [ ] ${(m[2] ?? '').trim()}` : l
    })
    .join('\n')
}

/** Acrescenta um item no fim e limpa itens vazios (`- [ ] `) deixados pelo modelo inicial. */
export function adicionarItem(texto: string, novo: string): string
{
  const t = novo.trim()
  if (!t) return texto
  const ls = linhas(texto).filter((l) =>
  {
    const m = l.match(ITEM_RE)
    return m ? (m[2] ?? '').trim().length > 0 : l.trim().length > 0
  })
  ls.push(`- [ ] ${t}`)
  return ls.join('\n')
}

export function removerItem(texto: string, indice: number): string
{
  const ls = linhas(texto)
  if (!ls[indice]?.match(ITEM_RE)) return texto
  ls.splice(indice, 1)
  return ls.join('\n')
}

export function progressoDaChecklist(texto: string): { feitos: number; total: number }
{
  const itens = itensDaChecklist(texto)
  return { feitos: itens.filter((i) => i.feito).length, total: itens.length }
}
