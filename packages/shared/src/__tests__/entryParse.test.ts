import { describe, expect, it } from 'vitest'
import { agruparItensDespejo, montarDespejo, parseEntrada, parseDespejo } from '../entryParse'
import { formatTaskDueTimestamp, parseTaskDueTimestamp } from '../dates'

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

describe('parseEntrada: data escrita', () =>
{
  it('lê data ISO', () =>
  {
    const lido = parseEntrada('entregar relatório 2026-12-18', REF)
    expect(lido.date).toBe('2026-12-18')
    expect(lido.titulo).toBe('entregar relatório')
    expect(lido.chips.find((c) => c.id === 'date')?.label).toBe('18 dez')
  })

  it('lê dia/mês com hora', () =>
  {
    const lido = parseEntrada('dentista 18/12 15h', REF)
    expect(lido.date).toBe('2026-12-18')
    expect(lido.time).toBe('15:00')
    expect(lido.titulo).toBe('dentista')
  })

  it('dia/mês que já passou há muito vai para o ano seguinte', () =>
  {
    expect(parseEntrada('fechar mês 05/01', REF).date).toBe('2027-01-05')
    expect(parseEntrada('venceu 10/12', REF).date).toBe('2026-12-10')
  })

  it('data inválida não vira data', () =>
  {
    const lido = parseEntrada('codigo 31/02', REF)
    expect(lido.chips.some((c) => c.id === 'date')).toBe(false)
  })

  it('link de imagem e duração seguem no mesmo item', () =>
  {
    const lido = parseEntrada('quadro https://cdn.x.com/q.webp 45 min', REF)
    expect(lido.linkKind).toBe('image')
    expect(lido.durationMin).toBe(45)
    expect(lido.titulo).toBe('quadro')
  })

  it('despejo lê uma coisa por linha', () =>
  {
    const itens = parseDespejo(
      'devolver o livro amanhã 16h\nlanche 8,00\nlembrar de levar a garrafa',
      REF,
    )
    expect(itens.map((item) => item.tipoSugerido)).toEqual(['tarefa', 'gasto', 'tarefa'])
    expect(itens[0].time).toBe('16:00')
    expect(itens[0].date).toBe('2026-12-14')
    expect(itens[1].amountCents).toBe(800)
    expect(itens[2].titulo).toBe('lembrar de levar a garrafa')
    expect(parseDespejo('  \n\n só uma \n', REF)).toHaveLength(1)
  })

  it('despejo quebra parágrafo corrido por ponto final e ponto e vírgula', () =>
  {
    const itens = parseDespejo(
      'amanhã comprar para o meu pai uma cueca. tenho que gastar 100 reais no vinho do evandro. lembrar de terminar o livro',
      REF,
    )
    expect(itens).toHaveLength(3)
    expect(itens[0].tipoSugerido).toBe('tarefa')
    expect(itens[0].date).toBe('2026-12-14')
    expect(itens[0].titulo).toBe('comprar para o meu pai uma cueca')

    expect(itens[1].tipoSugerido).toBe('gasto')
    expect(itens[1].amountCents).toBe(10000)
    expect(itens[1].titulo).toBe('vinho do evandro')

    expect(itens[2].tipoSugerido).toBe('tarefa')
    expect(itens[2].titulo).toBe('lembrar de terminar o livro')

    const pontoEVirgula = parseDespejo(
      'mercado R$ 1.250,40; ler https://exemplo.com/nota. ligar mãe',
      REF,
    )
    expect(pontoEVirgula).toHaveLength(3)
    expect(pontoEVirgula[0].amountCents).toBe(125040)
    expect(pontoEVirgula[0].titulo).toBe('mercado')
    expect(pontoEVirgula[1].link).toBe('https://exemplo.com/nota')
    expect(pontoEVirgula[2].titulo).toBe('ligar mãe')
  })

  it('horário que já passou hoje sem data explícita agenda automaticamente para amanhã', () =>
  {
    const agora2130 = new Date(2026, 11, 13, 21, 30, 0)
    const passou21 = parseEntrada('reunião 21:00', agora2130)
    expect(passou21.tipoSugerido).toBe('tarefa')
    expect(passou21.time).toBe('21:00')
    expect(passou21.date).toBe('2026-12-14')
    expect(passou21.chips.find((c) => c.id === 'date')?.label).toBe('Amanhã')

    const passou18 = parseEntrada('academia 18h', agora2130)
    expect(passou18.date).toBe('2026-12-14')
    expect(passou18.time).toBe('18:00')

    const aindaHoje = parseEntrada('revisar plano 22:00', agora2130)
    expect(aindaHoje.date).toBe('2026-12-13')

    const disseHoje = parseEntrada('ligar hoje 18h', agora2130)
    expect(disseHoje.date).toBe('2026-12-13')
  })

  it('reconhece palavras de compra e pagamento como gasto com valor ou contexto claro', () =>
  {
    const mercado = parseEntrada('mercado 150', REF)
    expect(mercado.tipoSugerido).toBe('gasto')
    expect(mercado.amountCents).toBe(15000)
    expect(mercado.titulo).toBe('mercado')

    const presente = parseEntrada('comprar presente 80', REF)
    expect(presente.tipoSugerido).toBe('gasto')
    expect(presente.amountCents).toBe(8000)
    expect(presente.titulo).toBe('presente')

    const pagar = parseEntrada('pagar luz 120', REF)
    expect(pagar.tipoSugerido).toBe('gasto')
    expect(pagar.amountCents).toBe(12000)
    expect(pagar.titulo).toBe('luz')

    expect(parseEntrada('pagar conta', REF).titulo).toBe('pagar conta')

    const contextoSemValor = parseEntrada('presente do evandro', REF)
    expect(contextoSemValor.tipoSugerido).toBe('gasto')
    expect(contextoSemValor.amountCents).toBeNull()
  })

  it('separa lista com vírgulas e e ao vivo e marca compra para tarefa e gasto', () =>
  {
    const itens = parseDespejo('comprar o presente do evandro, da vovó, vovô e pai', REF)
    expect(itens).toHaveLength(4)
    expect(itens.map((i) => i.titulo)).toEqual([
      'comprar o presente do evandro',
      'comprar o presente da vovó',
      'comprar o presente do vovô',
      'comprar o presente do pai',
    ])
    for (const item of itens)
    {
      expect(item.tipoSugerido).toBe('tarefa')
      expect(item.tambemTarefa).toBe(true)
      expect(item.tambemGasto).toBe(true)
    }

    const comValores = parseDespejo('comprar o presente do evandro 100, da vovó 80', REF)
    expect(comValores).toHaveLength(2)
    expect(comValores[0].amountCents).toBe(10000)
    expect(comValores[0].tambemTarefa).toBe(true)
    expect(comValores[0].tambemGasto).toBe(true)
    expect(comValores[1].amountCents).toBe(8000)
  })

  it('nunca inventa horário quando não há hora nem período explícito', () =>
  {
    const a = parseEntrada('comprar presente pro evandro', REF)
    expect(a.time).toBeNull()
    expect(a.horaMinutos).toBeNull()

    const b = parseEntrada('ir no shopping', REF)
    expect(b.time).toBeNull()
    expect(b.horaMinutos).toBeNull()

    const gastoSemValor = parseEntrada('comprei café', REF)
    expect(gastoSemValor.tipoSugerido).toBe('gasto')
    expect(gastoSemValor.amountCents).toBeNull()
    expect(gastoSemValor.time).toBeNull()
  })

  it('mapeia apenas períodos explícitos do dia para horário', () =>
  {
    const manha = parseEntrada('ligar pro médico de manhã', REF)
    expect(manha.time).toBe('09:00')
    expect(manha.horaMinutos).toBe(9 * 60)
    expect(manha.titulo).toBe('ligar pro médico')

    const tarde = parseEntrada('ir no banco à tarde', REF)
    expect(tarde.time).toBe('15:00')
    expect(tarde.horaMinutos).toBe(15 * 60)

    const fimDoDia = parseEntrada('revisar entrega no fim do dia', REF)
    expect(fimDoDia.time).toBe('18:00')
    expect(fimDoDia.horaMinutos).toBe(18 * 60)
    expect(fimDoDia.titulo).toBe('revisar entrega')

    const noite = parseEntrada('estudar à noite', REF)
    expect(noite.time).toBe('20:00')
    expect(noite.horaMinutos).toBe(20 * 60)
  })

  it('parseTaskDueTimestamp trata meia-noite UTC sem inventar 21:00 e preserva hora real', () =>
  {
    expect(parseTaskDueTimestamp('2026-12-15')).toEqual({ dataVencimento: '2026-12-15', horaMinutos: null })
    expect(parseTaskDueTimestamp('2026-12-15T00:00:00+00:00')).toEqual({ dataVencimento: '2026-12-15', horaMinutos: null })
    expect(parseTaskDueTimestamp('2026-12-15T00:00:00Z')).toEqual({ dataVencimento: '2026-12-15', horaMinutos: null })
    expect(parseTaskDueTimestamp('2026-12-15 00:00:00+00')).toEqual({ dataVencimento: '2026-12-15', horaMinutos: null })

    const gravado = formatTaskDueTimestamp('2026-12-15', 14 * 60 + 30)
    expect(gravado).toMatch(/^2026-12-15T14:30:00[+-]\d{2}:\d{2}$/)
    expect(parseTaskDueTimestamp(gravado)).toEqual({ dataVencimento: '2026-12-15', horaMinutos: 14 * 60 + 30 })
    expect(formatTaskDueTimestamp('2026-12-15', null)).toBe('2026-12-15')
  })
})


describe('compras viram subtarefas da ida', () =>
{
  const linhas = (texto: string) => parseDespejo(texto, REF).map((item, i) => ({ chave: String(i), item }))
  const resumo = (texto: string) => montarDespejo(linhas(texto)).map(({ linha, filhos }) => (
    filhos.length ? [linha.item.titulo, filhos.map((f) => f.item.passo)] : linha.item.linha
  ))

  it('a frase do mercado vira uma tarefa com checklist e a conta fica fora', () =>
  {
    const texto = 'passar no mercado, comprar queijo, banana e pagar conta'
    expect(resumo(texto)).toEqual([['Passar no mercado', ['queijo', 'banana']], 'pagar conta'])
    const ida = parseDespejo(texto, REF)[0]
    expect(ida.tipoSugerido).toBe('tarefa')
    expect(ida.tambemGasto).toBe(false)
    expect(ida.date).toBe('2026-12-13')
  })

  it.each([
    ['ir ao mercado\ncomprar queijo\nbanana', [['Ir ao mercado', ['queijo', 'banana']]]],
    ...[
      'ir no mercado e comprar queijo, banana e carne',
      'ir no mercado, e comprar queijo, banana, e carne',
      'ir no mercado e depois comprar queijo, banana e carne',
      'ir no mercado pra comprar queijo, banana, carne',
      'ir no mercado e comprar: queijo, banana e carne',
      'ir no mercado e compra queijo, banana e carne',
      'ir no mercado e comprar\nqueijo\nbanana\ncarne',
      'ir no mercado e comprar:\n- queijo\n- banana\n- carne',
    ].map((texto): [string, unknown[]] => [texto, [['Ir no mercado', ['queijo', 'banana', 'carne']]]]),
    ['ir ao mercado e comprar queijo, banana e carne e pagar conta', [['Ir ao mercado', ['queijo', 'banana', 'carne']], 'pagar conta']],
    ['passar no mercado, queijo, banana', [['Passar no mercado', ['queijo', 'banana']]]],
    ['passar no mercado e comprar queijo e banana', [['Passar no mercado', ['queijo', 'banana']]]],
    ['mercado: leite, pão de queijo, açúcar', [['Mercado', ['leite', 'pão de queijo', 'açúcar']]]],
    ['mercado:\n- leite\n- pão', [['Mercado', ['leite', 'pão']]]],
    ['passar no mercado\ncomprar pão de queijo, leite', [['Passar no mercado', ['pão de queijo', 'leite']]]],
    ['ir na farmácia comprar 2 sabonetes', [['Ir na farmácia', ['2 sabonetes']]]],
    ['passar no mercado, pagar conta, comprar queijo', [['Passar no mercado', ['queijo']], 'pagar conta']],
    ['passar no mercado, comprar queijo, passar na farmácia, comprar dipirona', [
      ['Passar no mercado', ['queijo']],
      ['Passar na farmácia', ['dipirona']],
    ]],
  ])('agrupa: %s', (texto, esperado) =>
  {
    expect(resumo(texto)).toEqual(esperado)
  })

  it.each([
    ['mercado 150, farmácia 40', ['mercado 150', 'farmácia 40']],
    ['mercado, academia, dentista', ['mercado', 'academia', 'dentista']],
    ['passar no mercado, academia, ligar pro pai', ['passar no mercado', 'academia', 'ligar pro pai']],
    ['passar no mercado\nlavar a louça\ncomprar passagem', ['passar no mercado', 'lavar a louça', 'comprar passagem']],
    ['passar no mercado, comprar vinho 40', ['passar no mercado', 'comprar vinho 40']],
    ['passar no mercado, comprar remédio na farmácia', ['passar no mercado', 'comprar remédio na farmácia']],
    ['comprar queijo, banana', ['comprar queijo', 'comprar banana']],
  ])('não agrupa: %s', (texto, esperado) =>
  {
    expect(resumo(texto)).toEqual(esperado)
  })

  it('data e hora ficam na ida, ditas antes ou depois dos itens', () =>
  {
    for (const texto of [
      'amanhã, passar no mercado 18h, comprar queijo e banana',
      'passar no mercado comprar queijo e banana amanhã 18h',
    ])
    {
      expect(resumo(texto)).toEqual([['Passar no mercado', ['queijo', 'banana']]])
      const ida = parseDespejo(texto, REF)[0]
      expect(ida.date).toBe('2026-12-14')
      expect(ida.time).toBe('18:00')
    }
  })

  it('valor dito na ida continua nela', () =>
  {
    const [ida, queijo] = parseDespejo('passar no mercado 150 reais, comprar queijo', REF)
    expect(ida.amountCents).toBe(15000)
    expect(ida.tambemGasto).toBe(true)
    expect(queijo.subtarefa).toBe(true)
    expect(queijo.amountCents).toBeNull()
  })

  it('soltar um item não arrasta os outros, e juntar leva os filhos', () =>
  {
    const l = linhas('ligar pro pai\npassar no mercado, comprar queijo, banana')
    const chaves = (pais: Record<string, string | null>, fora?: Set<string>) =>
      montarDespejo(l, pais, fora).map((g) => [g.linha.chave, g.filhos.map((f) => f.chave)])
    expect(chaves({})).toEqual([['0', []], ['1', ['2', '3']]])
    expect(chaves({ 2: null })).toEqual([['0', []], ['1', ['3']], ['2', []]])
    expect(chaves({ 1: '0' })).toEqual([['0', ['1', '2', '3']]])
    expect(chaves({}, new Set(['1']))).toEqual([['0', []], ['2', []], ['3', []]])
  })

  it('agrupa também itens que não vieram do parser local', () =>
  {
    const itens = ['passar no mercado', 'comprar queijo', 'banana'].map((linha) => ({ linha, ...parseEntrada(linha, REF) }))
    expect(agruparItensDespejo(itens, REF).map((i) => i.subtarefa)).toEqual([false, true, true])
  })
})
