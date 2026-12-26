/**
 * Planejar o mês: a pessoa escreve os gastos por categoria, quanto ganha e quanto quer guardar,
 * e o SunFy responde onde está o perigo, onde parar, quanto dá para guardar e onde investir.
 *
 * Tudo aqui é regra própria, sem rede: roda no celular, offline e de graça.
 * A rota /api/axel/finance-plan pode reescrever a resposta em texto livre, mas os números vêm daqui.
 */
import { FINANCE_CATEGORY_LABELS, type FinanceTx, effectiveOwnExpense } from './finance'
import type { ContaFixa } from './financeAccounts'

// ── Categorias do planejamento ──────────────────────────────────────────────

export type CategoriaPlano =
  | 'habitacao'
  | 'contas'
  | 'alimentacao'
  | 'delivery'
  | 'transporte'
  | 'saude'
  | 'educacao'
  | 'dividas'
  | 'assinaturas'
  | 'lazer'
  | 'compras'
  | 'outros'

export const CATEGORIA_PLANO_LABEL: Record<CategoriaPlano, string> = {
  habitacao: 'Moradia',
  contas: 'Contas da casa',
  alimentacao: 'Mercado',
  delivery: 'Delivery e restaurante',
  transporte: 'Transporte',
  saude: 'Saúde',
  educacao: 'Educação',
  dividas: 'Dívidas e parcelas',
  assinaturas: 'Assinaturas',
  lazer: 'Lazer',
  compras: 'Compras',
  outros: 'Outros',
}

/** Essencial = precisa pagar para viver. Desejo = dá para cortar sem prejuízo. */
const ESSENCIAIS = new Set<CategoriaPlano>(['habitacao', 'contas', 'alimentacao', 'transporte', 'saude', 'educacao', 'dividas'])

/** Teto saudável de cada categoria, em % da renda (referência de orçamento doméstico brasileiro). */
export const TETO_CATEGORIA: Record<CategoriaPlano, number> = {
  habitacao: 0.30,
  contas: 0.08,
  alimentacao: 0.15,
  delivery: 0.05,
  transporte: 0.12,
  saude: 0.08,
  educacao: 0.08,
  dividas: 0.15,
  assinaturas: 0.03,
  lazer: 0.07,
  compras: 0.07,
  outros: 0.05,
}

const PALAVRAS: { cat: CategoriaPlano; re: RegExp }[] = [
  { cat: 'habitacao', re: /\b(aluguel|condom[ií]nio|iptu|moradia|casa|apartamento|financiamento da casa)\b/i },
  { cat: 'contas', re: /\b(luz|energia|[aá]gua|internet|g[aá]s|celular|telefone|contas? da casa|contas? fixas?)\b/i },
  { cat: 'delivery', re: /\b(ifood|i food|delivery|restaurante|lanche|lanchonete|almo[cç]o fora|jantar fora|rappi|pizza|hamb[uú]rguer|padaria)\b/i },
  { cat: 'alimentacao', re: /\b(mercado|supermercado|feira|a[cç]ougue|comida|alimenta[cç][aã]o|hortifruti|sacol[aã]o)\b/i },
  { cat: 'transporte', re: /\b(uber|99|t[aá]xi|gasolina|combust[ií]vel|[oô]nibus|metr[oô]|transporte|carro|estacionamento|ped[aá]gio|moto)\b/i },
  { cat: 'saude', re: /\b(farm[aá]cia|rem[eé]dio|plano de sa[uú]de|m[eé]dico|consulta|dentista|academia|terapia|psic[oó]log[oa]|sa[uú]de)\b/i },
  { cat: 'educacao', re: /\b(curso|faculdade|escola|livro|educa[cç][aã]o|mensalidade|ingl[eê]s)\b/i },
  { cat: 'dividas', re: /\b(empr[eé]stimo|d[ií]vida|parcela|parcelas|cart[aã]o|fatura|cheque especial|consignado|acordo)\b/i },
  { cat: 'assinaturas', re: /\b(netflix|spotify|streaming|assinatura|assinaturas|prime|disney|hbo|max|youtube|globoplay|deezer|icloud)\b/i },
  { cat: 'lazer', re: /\b(cinema|bar|balada|show|viagem|passeio|lazer|role|rol[eê]|festa|jogo|games?)\b/i },
  { cat: 'compras', re: /\b(roupa|roupas|shopee|shein|amazon|mercado livre|compras?|sapato|maquiagem|perfume|eletr[oô]nico)\b/i },
]

/** Categoria do planejamento a partir de um texto livre ("uber", "netflix", "aluguel"). */
export function categoriaDoTexto(texto: string): CategoriaPlano
{
  for (const p of PALAVRAS) if (p.re.test(texto)) return p.cat
  return 'outros'
}

/** Categoria do app (lançamento) para categoria do planejamento. */
export function categoriaDoLancamento(tx: Pick<FinanceTx, 'categoria' | 'titulo'>): CategoriaPlano
{
  const pelaPalavra = categoriaDoTexto(tx.titulo ?? '')
  if (pelaPalavra !== 'outros') return pelaPalavra
  switch (tx.categoria)
  {
    case 'habitacao': return 'habitacao'
    case 'alimentacao': return 'alimentacao'
    case 'transporte': return 'transporte'
    case 'saude': return 'saude'
    case 'educacao': return 'educacao'
    case 'lazer': return 'lazer'
    case 'compras': return 'compras'
    default: return 'outros'
  }
}

// ── Plano ───────────────────────────────────────────────────────────────────

export type PlanoMes = {
  /** quanto entra no mês */
  renda: number | null
  /** gasto previsto ou real por categoria, em reais */
  gastos: Partial<Record<CategoriaPlano, number>>
  /** dinheiro já guardado (reserva) */
  reserva: number | null
  /** quanto quer guardar por mês */
  metaGuardar: number | null
}

export const PLANO_VAZIO: PlanoMes = { renda: null, gastos: {}, reserva: null, metaGuardar: null }

/** Lê "R$ 1.500,50", "1500", "2 mil", "1,5k" e devolve reais. */
export function lerValor(raw: string): number | null
{
  const m = raw.match(/(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(mil|k)?\b/i)
  if (!m) return null
  let s = m[1]
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '')
  else s = s.replace(',', '.')
  let n = Number(s)
  if (!Number.isFinite(n)) return null
  if (m[2]) n *= 1000
  return Math.round(n * 100) / 100
}

export type IntencaoLinha =
  | { tipo: 'renda'; valor: number }
  | { tipo: 'reserva'; valor: number }
  | { tipo: 'meta'; valor: number }
  | { tipo: 'gasto'; categoria: CategoriaPlano; valor: number; texto: string }
  | { tipo: 'compra'; valor: number; texto: string }
  | { tipo: 'pergunta'; assunto: 'investir' | 'perigo' | 'parar' | 'guardar' | 'resumo' }
  | { tipo: 'limpar' }

const RE_RENDA = /\b(ganho|ganhei|sal[aá]rio|recebo|recebi|renda|entra|entrada|faturo|pro labore|pr[oó]-labore)\b/i
const RE_RESERVA = /\b(guardad[oa]|reserva|poupan[cç]a|tenho .*(guardad|investid|aplicad)|investid[oa]|aplicad[oa])\b/i
const RE_META = /\b(quero guardar|guardar por m[eê]s|economizar|juntar|poupar|meta)\b/i
const RE_COMPRA = /\b(posso comprar|d[aá] pra comprar|da para comprar|vale a pena comprar|consigo comprar|quero comprar)\b/i

/** Separa a mensagem em linhas ("mercado 800, uber 300\n aluguel 1500") e lê cada uma. */
export function lerMensagem(texto: string): IntencaoLinha[]
{
  const limpo = texto.trim()
  if (!limpo) return []
  if (/^(limpar|zerar|recome[cç]ar|apagar tudo)\b/i.test(limpo)) return [{ tipo: 'limpar' }]

  const partes = limpo
    .split(/\n|;|,(?!\d{1,2}\b)| e (?=[a-zà-ú])/i)
    .map((p) => p.trim())
    .filter(Boolean)

  const out: IntencaoLinha[] = []
  for (const parte of partes)
  {
    const valor = lerValor(parte)
    if (valor == null || valor <= 0)
    {
      if (/invest|aplicar|render/i.test(parte)) out.push({ tipo: 'pergunta', assunto: 'investir' })
      else if (/perigo|risco|apertad|estour/i.test(parte)) out.push({ tipo: 'pergunta', assunto: 'perigo' })
      else if (/parar|cortar|cortes?|reduzir|diminuir/i.test(parte)) out.push({ tipo: 'pergunta', assunto: 'parar' })
      else if (/guardar|economi|sobra|poupar/i.test(parte)) out.push({ tipo: 'pergunta', assunto: 'guardar' })
      else if (/resumo|como estou|como t[oô]|situa[cç][aã]o|plano/i.test(parte)) out.push({ tipo: 'pergunta', assunto: 'resumo' })
      continue
    }
    if (RE_COMPRA.test(parte)) out.push({ tipo: 'compra', valor, texto: parte })
    else if (RE_META.test(parte)) out.push({ tipo: 'meta', valor })
    else if (RE_RESERVA.test(parte)) out.push({ tipo: 'reserva', valor })
    else if (RE_RENDA.test(parte)) out.push({ tipo: 'renda', valor })
    else out.push({ tipo: 'gasto', categoria: categoriaDoTexto(parte), valor, texto: parte })
  }
  return out
}

/** Aplica as linhas lidas ao plano. Gasto na mesma categoria na mesma mensagem soma; em mensagem nova substitui. */
export function aplicarMensagem(plano: PlanoMes, linhas: IntencaoLinha[]): PlanoMes
{
  if (linhas.some((l) => l.tipo === 'limpar')) return { ...PLANO_VAZIO, gastos: {} }
  const gastos = { ...plano.gastos }
  const tocadas = new Set<CategoriaPlano>()
  let { renda, reserva, metaGuardar } = plano
  for (const l of linhas)
  {
    if (l.tipo === 'renda') renda = l.valor
    else if (l.tipo === 'reserva') reserva = l.valor
    else if (l.tipo === 'meta') metaGuardar = l.valor
    else if (l.tipo === 'gasto')
    {
      gastos[l.categoria] = tocadas.has(l.categoria) ? (gastos[l.categoria] ?? 0) + l.valor : l.valor
      tocadas.add(l.categoria)
    }
  }
  return { renda, gastos, reserva, metaGuardar }
}

/** Monta o plano a partir dos lançamentos do mês e das contas fixas ativas. */
export function planoDosLancamentos(txs: FinanceTx[], fixas: ContaFixa[] = [], ref = new Date()): PlanoMes
{
  const mes = `${ref.getFullYear()}-${String(ref.getMonth() + 1).padStart(2, '0')}`
  const gastos: Partial<Record<CategoriaPlano, number>> = {}
  let renda = 0
  for (const t of txs)
  {
    if (!t?.data?.startsWith(mes) || t.transferPairId) continue
    if (t.tipo === 'receita')
    {
      renda += Number(t.valor) || 0
      continue
    }
    const v = effectiveOwnExpense(t)
    if (v <= 0) continue
    const c = categoriaDoLancamento(t)
    gastos[c] = Math.round(((gastos[c] ?? 0) + v) * 100) / 100
  }
  // fixa ainda não lançada no mês entra pelo valor previsto
  for (const f of fixas)
  {
    if (!f.ativa || !(f.valor > 0)) continue
    const lancada = txs.some((t) => t.fixaId === String(f.id) && t.data?.startsWith(mes))
    if (lancada) continue
    const c = categoriaDoLancamento({ categoria: f.categoria, titulo: f.nome })
    gastos[c] = Math.round(((gastos[c] ?? 0) + f.valor) * 100) / 100
  }
  return { renda: renda > 0 ? Math.round(renda * 100) / 100 : null, gastos, reserva: null, metaGuardar: null }
}

// ── Conselho ────────────────────────────────────────────────────────────────

export type TomConselho = 'perigo' | 'atencao' | 'ok'

export type LinhaCategoria = {
  categoria: CategoriaPlano
  label: string
  valor: number
  /** % da renda */
  pct: number | null
  teto: number | null
  essencial: boolean
  acimaDoTeto: boolean
}

export type Corte = {
  categoria: CategoriaPlano
  label: string
  de: number
  para: number
  economia: number
}

export type Conselho = {
  tom: TomConselho
  renda: number | null
  totalGastos: number
  essenciais: number
  desejos: number
  sobra: number | null
  /** % da renda já comprometida */
  comprometido: number | null
  categorias: LinhaCategoria[]
  perigos: string[]
  cortes: Corte[]
  economiaPossivel: number
  /** quanto dá para guardar por mês depois dos cortes */
  guardarSugerido: number
  reservaIdeal: number
  faltaReserva: number
  /** meses para completar a reserva guardando guardarSugerido */
  mesesParaReserva: number | null
  investir: string[]
  /** gasto livre por dia para não estourar */
  limiteDiario: number | null
  faltaInformar: ('renda' | 'gastos')[]
}

const r2 = (n: number) => Math.round(n * 100) / 100
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export function calcularConselho(plano: PlanoMes, opts: { diasRestantes?: number } = {}): Conselho
{
  const renda = plano.renda && plano.renda > 0 ? plano.renda : null
  const entradas = (Object.entries(plano.gastos) as [CategoriaPlano, number][])
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])

  const categorias: LinhaCategoria[] = entradas.map(([categoria, valor]) =>
  {
    const teto = renda ? r2(renda * TETO_CATEGORIA[categoria]) : null
    return {
      categoria,
      label: CATEGORIA_PLANO_LABEL[categoria],
      valor,
      pct: renda ? valor / renda : null,
      teto,
      essencial: ESSENCIAIS.has(categoria),
      acimaDoTeto: teto != null && valor > teto * 1.05,
    }
  })

  const totalGastos = r2(categorias.reduce((a, c) => a + c.valor, 0))
  const essenciais = r2(categorias.filter((c) => c.essencial).reduce((a, c) => a + c.valor, 0))
  const desejos = r2(totalGastos - essenciais)
  const sobra = renda != null ? r2(renda - totalGastos) : null
  const comprometido = renda ? totalGastos / renda : null

  const faltaInformar: Conselho['faltaInformar'] = []
  if (!renda) faltaInformar.push('renda')
  if (categorias.length === 0) faltaInformar.push('gastos')

  // cortes: primeiro o que é desejo, depois essencial negociável (delivery já é desejo)
  const cortes: Corte[] = categorias
    .filter((c) => c.acimaDoTeto && c.teto != null && c.categoria !== 'habitacao' && c.categoria !== 'dividas')
    .sort((a, b) => Number(a.essencial) - Number(b.essencial) || (b.valor - (b.teto ?? 0)) - (a.valor - (a.teto ?? 0)))
    .map((c) => ({
      categoria: c.categoria,
      label: c.label,
      de: c.valor,
      para: Math.floor((c.teto ?? 0) / 10) * 10,
      economia: r2(c.valor - Math.floor((c.teto ?? 0) / 10) * 10),
    }))
    .filter((c) => c.economia >= 10)
    .slice(0, 4)
  const economiaPossivel = r2(cortes.reduce((a, c) => a + c.economia, 0))

  const perigos: string[] = []
  if (sobra != null && sobra < 0)
  {
    perigos.push(`Sai ${brl(Math.abs(sobra))} a mais do que entra. Esse buraco vira cartão ou cheque especial no mês que vem.`)
  }
  const moradia = categorias.find((c) => c.categoria === 'habitacao')
  if (moradia?.pct != null && moradia.pct > 0.35)
  {
    perigos.push(`Moradia leva ${Math.round(moradia.pct * 100)}% da renda. Acima de 35% sobra pouco para o resto do mês.`)
  }
  const dividas = categorias.find((c) => c.categoria === 'dividas')
  if (dividas?.pct != null && dividas.pct > 0.2)
  {
    perigos.push(`Dívidas e parcelas pegam ${Math.round(dividas.pct * 100)}% da renda. Evite parcelar qualquer coisa nova até isso cair.`)
  }
  if (renda && desejos / renda > 0.3)
  {
    perigos.push(`Gastos que dá para cortar somam ${brl(desejos)} (${Math.round((desejos / renda) * 100)}% da renda). O saudável é até 30%.`)
  }
  for (const c of categorias)
  {
    if (!c.acimaDoTeto || c.essencial || c.teto == null) continue
    perigos.push(`${c.label}: ${brl(c.valor)}, o teto para a sua renda é ${brl(c.teto)}.`)
  }

  const guardarBase = sobra != null ? Math.max(0, sobra) : 0
  const guardarSugerido = r2(Math.max(guardarBase + economiaPossivel, plano.metaGuardar ?? 0) > 0
    ? Math.min(guardarBase + economiaPossivel, renda ?? Infinity)
    : 0)

  const custoEssencial = essenciais > 0 ? essenciais : totalGastos
  const reservaIdeal = r2(custoEssencial * 6)
  const faltaReserva = r2(Math.max(0, reservaIdeal - (plano.reserva ?? 0)))
  const mesesParaReserva = faltaReserva > 0 && guardarSugerido > 0 ? Math.ceil(faltaReserva / guardarSugerido) : faltaReserva > 0 ? null : 0

  const investir: string[] = []
  if (sobra != null && sobra < 0)
  {
    investir.push('Investir agora não é o passo. Primeiro feche o mês no azul com os cortes abaixo.')
  }
  else if (dividas?.pct != null && dividas.pct > 0.1)
  {
    investir.push('Quitar dívida cara rende mais que qualquer investimento: juros de cartão passam de 10% ao mês. Use a sobra para antecipar parcelas.')
  }
  else if (faltaReserva > 0)
  {
    investir.push(`Primeiro a reserva de emergência: ${brl(reservaIdeal)} (6 meses do essencial). Faltam ${brl(faltaReserva)}.`)
    investir.push('Onde deixar a reserva: Tesouro Selic ou CDB com liquidez diária que pague 100% do CDI ou mais. Dá para sacar quando precisar.')
  }
  else
  {
    investir.push('Reserva completa. A sobra pode ir para prazos mais longos.')
    investir.push('Para daqui a 2 a 5 anos: Tesouro Prefixado ou CDB com vencimento. Para aposentadoria: Tesouro IPCA+.')
    investir.push('Renda variável (ações, fundos imobiliários) só com o que você não vai precisar por 5 anos ou mais.')
  }
  if (plano.metaGuardar && guardarSugerido < plano.metaGuardar && renda)
  {
    investir.push(`A meta de guardar ${brl(plano.metaGuardar)} por mês ainda não fecha: com os cortes dá ${brl(guardarSugerido)}.`)
  }

  const dias = Math.max(1, opts.diasRestantes ?? 30)
  const livre = renda != null ? renda - essenciais - Math.max(plano.metaGuardar ?? 0, renda * 0.1) : null
  const limiteDiario = livre != null ? r2(Math.max(0, livre) / dias) : null

  const tom: TomConselho = (sobra != null && sobra < 0) || (comprometido != null && comprometido > 0.95)
    ? 'perigo'
    : perigos.length > 0 || (comprometido != null && comprometido > 0.8)
      ? 'atencao'
      : 'ok'

  return {
    tom,
    renda,
    totalGastos,
    essenciais,
    desejos,
    sobra,
    comprometido,
    categorias,
    perigos,
    cortes,
    economiaPossivel,
    guardarSugerido,
    reservaIdeal,
    faltaReserva,
    mesesParaReserva,
    investir,
    limiteDiario,
    faltaInformar,
  }
}

/** Resposta curta para "posso comprar X?" usando o plano atual. */
export function responderCompra(c: Conselho, valor: number): string
{
  if (c.renda == null) return 'Me diga quanto entra por mês (ex.: "ganho 3500") para eu conferir essa compra.'
  const sobra = c.sobra ?? 0
  if (sobra <= 0) return `Agora não. O mês já fecha ${sobra < 0 ? `com ${brl(Math.abs(sobra))} faltando` : 'no zero'}. Essa compra de ${brl(valor)} entraria no cartão.`
  if (valor <= sobra * 0.3) return `Dá. ${brl(valor)} é ${Math.round((valor / sobra) * 100)}% do que sobra no mês (${brl(sobra)}).`
  if (valor <= sobra) return `Cabe, mas aperta: leva ${Math.round((valor / sobra) * 100)}% da sobra de ${brl(sobra)}. Se puder, espere o próximo mês ou junte em 2 meses.`
  const meses = Math.ceil(valor / Math.max(1, sobra))
  return `Não cabe neste mês: a sobra é ${brl(sobra)}. Guardando tudo, dá em ${meses} ${meses === 1 ? 'mês' : 'meses'}. Parcelar vai comer a sobra dos próximos meses.`
}

/** Texto de resposta montado com as regras, para mostrar na conversa. */
export function textoDoConselho(c: Conselho, assunto: 'resumo' | 'investir' | 'perigo' | 'parar' | 'guardar' = 'resumo'): string[]
{
  if (c.faltaInformar.includes('renda') && c.faltaInformar.includes('gastos'))
  {
    return ['Escreva quanto entra e seus gastos, um por linha. Exemplo:', 'ganho 3500\naluguel 1200\nmercado 800\nifood 300\nuber 200']
  }
  if (c.faltaInformar.includes('renda'))
  {
    return [`Anotei ${brl(c.totalGastos)} em gastos. Agora me diga quanto entra por mês (ex.: "salário 3500").`]
  }
  if (c.faltaInformar.includes('gastos'))
  {
    return [`Renda de ${brl(c.renda ?? 0)} anotada. Agora os gastos por categoria (ex.: "aluguel 1200, mercado 700").`]
  }

  const linhas: string[] = []
  const sobra = c.sobra ?? 0
  if (assunto === 'resumo' || assunto === 'perigo')
  {
    linhas.push(sobra >= 0
      ? `Entra ${brl(c.renda ?? 0)}, sai ${brl(c.totalGastos)}. Sobra ${brl(sobra)} (${Math.round(((c.comprometido ?? 0)) * 100)}% comprometido).`
      : `Entra ${brl(c.renda ?? 0)}, sai ${brl(c.totalGastos)}. Faltam ${brl(Math.abs(sobra))}.`)
    if (c.perigos.length) linhas.push(...c.perigos.slice(0, assunto === 'perigo' ? 6 : 3))
    else if (assunto === 'perigo') linhas.push('Nenhuma categoria passou do teto. Mês sob controle.')
  }
  if (assunto === 'resumo' || assunto === 'parar')
  {
    if (c.cortes.length)
    {
      linhas.push(`Onde parar: ${c.cortes.map((k) => `${k.label} de ${brl(k.de)} para ${brl(k.para)}`).join('; ')}. Isso libera ${brl(c.economiaPossivel)} por mês.`)
    }
    else if (assunto === 'parar')
    {
      linhas.push('Nenhum corte necessário: todas as categorias estão dentro do teto.')
    }
  }
  if (assunto === 'resumo' || assunto === 'guardar')
  {
    if (c.guardarSugerido > 0)
    {
      linhas.push(`Dá para guardar ${brl(c.guardarSugerido)} por mês.${c.mesesParaReserva ? ` A reserva fica pronta em ${c.mesesParaReserva} ${c.mesesParaReserva === 1 ? 'mês' : 'meses'}.` : ''}`)
    }
    if (c.limiteDiario != null) linhas.push(`Para o dia a dia, mire em até ${brl(c.limiteDiario)} por dia fora as contas.`)
  }
  if (assunto === 'resumo' || assunto === 'investir')
  {
    linhas.push(...(assunto === 'investir' ? c.investir : c.investir.slice(0, 1)))
    if (assunto === 'investir') linhas.push('Isto é orientação geral, não recomendação de um produto específico.')
  }
  return linhas
}

/** Rótulo de categoria do app usado nos lançamentos, para mostrar junto do plano. */
export function rotuloCategoriaApp(cat: string): string
{
  return FINANCE_CATEGORY_LABELS[cat as keyof typeof FINANCE_CATEGORY_LABELS] ?? cat
}
