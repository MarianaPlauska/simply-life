import { describe, expect, it } from 'vitest'
import { adicionarItem, alternarItem, desmarcarTudo, itensDaChecklist, progressoDaChecklist, removerItem } from '../checklistTexto'

const LISTA = 'Viagem\n- [x] Passaporte\n- [ ] Carregador\n* [X] Remédios\n- [ ] '

describe('checklistTexto', () =>
{
  it('lê itens marcados e por fazer, ignorando linha comum e item vazio', () =>
  {
    expect(itensDaChecklist(LISTA)).toEqual([
      { indice: 1, texto: 'Passaporte', feito: true },
      { indice: 2, texto: 'Carregador', feito: false },
      { indice: 3, texto: 'Remédios', feito: true },
    ])
    expect(progressoDaChecklist(LISTA)).toEqual({ feitos: 2, total: 3 })
  })

  it('alterna só a linha pedida', () =>
  {
    const out = alternarItem(LISTA, 2)
    expect(itensDaChecklist(out)[1]).toEqual({ indice: 2, texto: 'Carregador', feito: true })
    expect(alternarItem(LISTA, 0)).toBe(LISTA)
  })

  it('desmarca tudo e mantém o texto comum', () =>
  {
    const out = desmarcarTudo(LISTA)
    expect(itensDaChecklist(out).every((i) => !i.feito)).toBe(true)
    expect(out.split('\n')[0]).toBe('Viagem')
  })

  it('adiciona no fim e limpa itens vazios do modelo', () =>
  {
    expect(adicionarItem('- [ ] \n- [ ] ', 'Arroz')).toBe('- [ ] Arroz')
    expect(adicionarItem(LISTA, '  ')).toBe(LISTA)
    expect(itensDaChecklist(adicionarItem(LISTA, 'Toalha')).pop()?.texto).toBe('Toalha')
  })

  it('remove só item', () =>
  {
    expect(itensDaChecklist(removerItem(LISTA, 1)).map((i) => i.texto)).toEqual(['Carregador', 'Remédios'])
    expect(removerItem(LISTA, 0)).toBe(LISTA)
  })
})
