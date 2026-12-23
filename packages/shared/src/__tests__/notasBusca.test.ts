import { describe, expect, it } from 'vitest'
import { filtrarNotas, notaFixada } from '../notasBusca'
import { searchEverything } from '../globalSearch'

const notas = [
  { id: 5, titulo: 'Mercado', conteudo: 'pão, café, maçã', fixado: 0 },
  { id: 4, titulo: 'Wi-Fi casa', conteudo: 'rede Sol, senha 1234', fixado: 1 },
  { id: 3, titulo: null, conteudo: 'Ligar para a Ótica', fixado: 0 },
  { id: 2, titulo: 'Códigos', conteudo: 'portão 88', fixado: true },
]

describe('filtrarNotas', () =>
{
  it('sem busca devolve tudo com fixadas primeiro, ordem original em cada grupo', () =>
  {
    expect(filtrarNotas(notas, '').map((n) => n.id)).toEqual([4, 2, 5, 3])
    expect(filtrarNotas(notas, '   ').map((n) => n.id)).toEqual([4, 2, 5, 3])
  })

  it('ignora acento e caixa no título e no conteúdo', () =>
  {
    expect(filtrarNotas(notas, 'CAFE').map((n) => n.id)).toEqual([5])
    expect(filtrarNotas(notas, 'otica').map((n) => n.id)).toEqual([3])
    expect(filtrarNotas(notas, 'codigos').map((n) => n.id)).toEqual([2])
  })

  it('exige todos os termos', () =>
  {
    expect(filtrarNotas(notas, 'wi-fi senha').map((n) => n.id)).toEqual([4])
    expect(filtrarNotas(notas, 'wi-fi portão')).toEqual([])
  })

  it('mantém fixadas no topo entre os resultados', () =>
  {
    expect(filtrarNotas(notas, 'o').map((n) => n.id)).toEqual([4, 2, 5, 3])
  })

  it('aceita fixado numérico, booleano ou nulo', () =>
  {
    expect(notaFixada({ fixado: 1 })).toBe(true)
    expect(notaFixada({ fixado: true })).toBe(true)
    expect(notaFixada({ fixado: 0 })).toBe(false)
    expect(notaFixada({ fixado: null })).toBe(false)
  })
})

describe('busca global de notas', () =>
{
  it('abre a nota certa e põe a fixada na frente com o mesmo texto', () =>
  {
    const hits = searchEverything('senha', {
      notes: [
        { id: '1', titulo: 'Banco', conteudo: 'senha do app' },
        { id: '2', titulo: 'Casa', conteudo: 'senha do portão', fixado: true },
      ],
    })
    expect(hits.map((h) => h.id)).toEqual(['2', '1'])
    expect(hits[0].route).toBe('/diario?visao=anotacoes&nota=2')
    expect(hits[0].subtitle).toBe('Anotação fixada')
  })
})
