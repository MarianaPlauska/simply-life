import { describe, expect, it } from 'vitest'
import { parseEntrada } from '../entryParse'

/** Domingo, 13 dez 2026, no fuso do teste. Amanhã é 14. */
const REF = new Date(2026, 11, 13, 21, 0, 0)

describe('parseEntrada', () =>
{
  it('lê recorrência semanal e horário em 7h', () =>
  {
    const lido = parseEntrada('academia seg qua sex 7h', REF)
    expect(lido.tipoSugerido).toBe('tarefa')
    expect(lido.titulo).toBe('academia')
    expect(lido.time).toBe('07:00')
    expect(lido.horaMinutos).toBe(7 * 60)
    expect(lido.rrule).toBe('FREQ=WEEKLY;BYDAY=MO,WE,FR')
    expect(lido.weekdays).toEqual(['MO', 'WE', 'FR'])
    expect(lido.date).toBe('2026-12-14')
    expect(lido.amountCents).toBeNull()
    expect(lido.chips.map((c) => c.label)).toEqual(['07:00', 'Seg · Qua · Sex'])
  })

  it('lê amanhã e 16h', () =>
  {
    const lido = parseEntrada('devolver o livro amanhã 16h', REF)
    expect(lido.tipoSugerido).toBe('tarefa')
    expect(lido.titulo).toBe('devolver o livro')
    expect(lido.date).toBe('2026-12-14')
    expect(lido.time).toBe('16:00')
    expect(lido.rrule).toBeNull()
  })

  it('lê gasto em reais com centavos inteiros', () =>
  {
    const lido = parseEntrada('lanche 8,00', REF)
    expect(lido.tipoSugerido).toBe('gasto')
    expect(lido.titulo).toBe('lanche')
    expect(lido.amountCents).toBe(800)
    expect(lido.date).toBeNull()
    expect(lido.time).toBeNull()
    expect(lido.chips.map((c) => c.id)).toEqual(['money'])
  })

  it('aceita R$ e milhar com ponto', () =>
  {
    const lido = parseEntrada('mercado R$ 1.250,40', REF)
    expect(lido.tipoSugerido).toBe('gasto')
    expect(lido.titulo).toBe('mercado')
    expect(lido.amountCents).toBe(125040)
  })

  it('trata frase sem âncora como tarefa de hoje', () =>
  {
    const lido = parseEntrada('lembrar de levar a garrafa', REF)
    expect(lido.tipoSugerido).toBe('tarefa')
    expect(lido.titulo).toBe('lembrar de levar a garrafa')
    expect(lido.date).toBe('2026-12-13')
    expect(lido.time).toBeNull()
    expect(lido.amountCents).toBeNull()
    expect(lido.rrule).toBeNull()
  })

  it('lê horário 24h', () =>
  {
    const lido = parseEntrada('Ir na loja da claro 21:00', REF)
    expect(lido.titulo).toBe('Ir na loja da claro')
    expect(lido.time).toBe('21:00')
    expect(lido.horaMinutos).toBe(21 * 60)
    expect(lido.tipoSugerido).toBe('tarefa')
  })

  it('não confunde depois de amanhã com amanhã', () =>
  {
    const lido = parseEntrada('ligar depois de amanhã', REF)
    expect(lido.date).toBe('2026-12-15')
    expect(lido.titulo).toBe('ligar')
    expect(lido.chips.find((c) => c.id === 'date')?.label).toBe('Depois de amanhã')
  })

  it('tira link e imagem do título', () =>
  {
    const link = parseEntrada('ler https://exemplo.com/nota amanhã', REF)
    expect(link.titulo).toBe('ler')
    expect(link.link).toBe('https://exemplo.com/nota')
    expect(link.linkKind).toBe('link')
    expect(link.date).toBe('2026-12-14')
    expect(link.chips.some((c) => c.id === 'link' && c.label === 'exemplo.com')).toBe(true)

    const foto = parseEntrada('referencia https://cdn.exemplo.com/a.jpg', REF)
    expect(foto.titulo).toBe('referencia')
    expect(foto.linkKind).toBe('image')
    expect(foto.chips.find((c) => c.id === 'link')?.label).toBe('Imagem')
  })

  it('é estável para a mesma frase e o mesmo dia', () =>
  {
    const a = parseEntrada('academia seg qua sex 7h', REF)
    const b = parseEntrada('academia seg qua sex 7h', REF)
    expect(a).toEqual(b)
  })
})
