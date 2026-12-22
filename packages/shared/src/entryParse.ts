import { localTodayIso } from './dates'

/**
 * Leitura local de uma entrada livre em português.
 * Sem rede e sem modelo: a mesma frase, no mesmo dia, sempre devolve o mesmo resultado.
 */

export type EntradaTipo = 'tarefa' | 'gasto' | 'nota'

export type EntradaChipId = 'time' | 'date' | 'money' | 'repeat' | 'duration' | 'link'

export type EntradaChip = {
  id: EntradaChipId
  label: string
}

export type EntradaLida = {
  /** Gasto quando há valor em reais ou gasto direto. Nos outros casos, tarefa. Nota só se a pessoa escolher. */
  tipoSugerido: EntradaTipo
  /** true quando o item também faz sentido como tarefa (ex.: "comprar presente 80", "tenho que gastar 100 reais no vinho") */
  tambemTarefa?: boolean
  /** true quando o item tem intenção de compra/pagamento (pode ir também para gastos) */
  tambemGasto?: boolean
  titulo: string
  /** YYYY-MM-DD. Nulo em gasto sem data dita. */
  date: string | null
  /** HH:MM */
  time: string | null
  horaMinutos: number | null
  amountCents: number | null
  /** RFC 5545, sem o prefixo RRULE: */
  rrule: string | null
  weekdays: string[]
  intervalDays: number | null
  durationMin: number | null
  /** Endereço tirado do texto. Imagem quando o caminho termina em foto. */
  link: string | null
  linkKind: 'link' | 'image' | null
  chips: EntradaChip[]
  /** Quando avisar antes do compromisso, sugerido pela IA no "Organizar texto" (ver avisoAntes.ts). */
  avisoIa?: { ids: ('semana' | 'vespera' | 'manha' | '2h' | '1h' | '30min' | 'na-hora')[]; motivo?: string }
}

const WEEK_ORDER = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const

const DAY_RULES: { re: RegExp; code: string; label: string }[] = [
  { re: /\b(?:segunda(?:-feira)?|seg)\b/gi, code: 'MO', label: 'Seg' },
  { re: /\b(?:ter[cç]a(?:-feira)?|terca(?:-feira)?|ter)\b/gi, code: 'TU', label: 'Ter' },
  { re: /\b(?:quarta(?:-feira)?|qua)\b/gi, code: 'WE', label: 'Qua' },
  { re: /\b(?:quinta(?:-feira)?|qui)\b/gi, code: 'TH', label: 'Qui' },
  { re: /\b(?:sexta(?:-feira)?|sex)\b/gi, code: 'FR', label: 'Sex' },
  { re: /\bs[aá]bado\b|\bs[aá]b\b/gi, code: 'SA', label: 'Sáb' },
  { re: /\b(?:domingo|dom)\b/gi, code: 'SU', label: 'Dom' },
]

// `\b` falha depois de ã: em JS, letra acentuada não é caractere de palavra.
const RELATIVE: { re: RegExp; days: number; label: string }[] = [
  { re: /(?:^|\s)depois de amanh[aã](?=\s|$|[,.])/gi, days: 2, label: 'Depois de amanhã' },
  { re: /(?:^|\s)amanh[aã](?=\s|$|[,.])/gi, days: 1, label: 'Amanhã' },
  { re: /(?:^|\s)hoje(?=\s|$|[,.])/gi, days: 0, label: 'Hoje' },
  { re: /(?:^|\s)ontem(?=\s|$|[,.])/gi, days: -1, label: 'Ontem' },
]

const PERIOD_RULES: { re: RegExp; time: string; horaMinutos: number }[] = [
  { re: /(?:^|\s)(?:no\s+)?(?:fim|final)\s+do\s+dia(?=\s|$|[,.])/gi, time: '18:00', horaMinutos: 18 * 60 },
  { re: /(?:^|\s)(?:de|pela|na)\s+manh[aã](?=\s|$|[,.])/gi, time: '09:00', horaMinutos: 9 * 60 },
  { re: /(?:^|\s)(?:[àa]|de|pela)\s+tarde(?=\s|$|[,.])/gi, time: '15:00', horaMinutos: 15 * 60 },
  { re: /(?:^|\s)(?:[àa]|de|pela)\s+noite(?=\s|$|[,.])/gi, time: '20:00', horaMinutos: 20 * 60 },
]

function shiftIso(iso: string, days: number): string
{
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m ?? 1) - 1, (d ?? 1) + days)
  return localTodayIso(dt)
}

function cleanTitle(raw: string): string
{
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[\s,.;:|-]+|[\s,.;:|-]+$/g, '')
    .trim()
}

function pad(n: number): string
{
  return String(n).padStart(2, '0')
}

function clock(h: number, m: number): { time: string; horaMinutos: number } | null
{
  if (h > 23 || m > 59) return null
  return { time: `${pad(h)}:${pad(m)}`, horaMinutos: h * 60 + m }
}

function brlLabel(cents: number): string
{
  const neg = cents < 0
  const abs = Math.abs(cents)
  const reais = Math.floor(abs / 100)
  const cent = abs % 100
  return `${neg ? '-' : ''}R$ ${reais},${pad(cent)}`
}

function take(source: string, re: RegExp): { hit: RegExpMatchArray | null; rest: string }
{
  re.lastIndex = 0
  const hit = re.exec(source)
  re.lastIndex = 0
  if (!hit || hit.index == null) return { hit: null, rest: source }
  const rest = `${source.slice(0, hit.index)} ${source.slice(hit.index + hit[0].length)}`
  return { hit, rest }
}

function nextWeekday(today: string, ref: Date, codes: string[]): string
{
  const todayDow = ref.getDay()
  const map: Record<string, number> = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 }
  let best = 7
  for (const code of codes)
  {
    const target = map[code]
    if (target == null) continue
    const delta = (target - todayDow + 7) % 7
    if (delta < best) best = delta
  }
  return shiftIso(today, best === 7 ? 0 : best)
}

/** Lê uma frase. `ref` fixa o "hoje" para testes e para o dia civil do aparelho. */
export function parseEntrada(text: string, ref = new Date()): EntradaLida
{
  const today = localTodayIso(ref)
  let rest = text.replace(/\s+/g, ' ').trim()

  let link: string | null = null
  let linkKind: 'link' | 'image' | null = null
  const urlHit = take(rest, /https?:\/\/[^\s]+/i)
  if (urlHit.hit)
  {
    const url = urlHit.hit[0].replace(/[),.;]+$/g, '')
    link = url
    linkKind = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url) ? 'image' : 'link'
    rest = urlHit.rest
  }

  let amountCents: number | null = null
  const moneyDecimal = take(rest, /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?:\s*(?:reais|real)\b)?/i)
  const moneyReais = moneyDecimal.hit ? null : take(rest, /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:reais|real)\b/i)
  const moneyPrefix = moneyDecimal.hit || moneyReais?.hit ? null : take(rest, /r\$\s*(\d{1,3}(?:\.\d{3})+|\d+)\b/i)
  const moneyHit = moneyDecimal.hit ?? moneyReais?.hit ?? moneyPrefix?.hit ?? null
  if (moneyHit)
  {
    const reais = Number((moneyHit[1] ?? '0').replace(/\./g, ''))
    const cents = moneyDecimal.hit ? Number(moneyHit[2] ?? '0') : 0
    if (Number.isFinite(reais) && Number.isFinite(cents))
    {
      amountCents = reais * 100 + cents
      rest = moneyDecimal.hit ? moneyDecimal.rest : (moneyReais?.hit ? moneyReais.rest : (moneyPrefix?.rest ?? rest))
    }
  }

  let durationMin: number | null = null
  const dur = take(rest, /\b(\d{1,3})\s*min\b/i)
  if (dur.hit)
  {
    const n = Number(dur.hit[1])
    if (n > 0 && n <= 720)
    {
      durationMin = n
      rest = dur.rest
    }
  }

  let time: string | null = null
  let horaMinutos: number | null = null
  let explicitClock = false
  // "às 14h" sai inteiro: sem isso o título ficava "Dentista às"
  const hm = take(rest, /(?:(?:^|\s)(?:[àa]s|[àa]|das|pelas)\s+)?\b([01]?\d|2[0-3]):([0-5]\d)\b/i)
  const hOnly = hm.hit ? null : take(rest, /(?:(?:^|\s)(?:[àa]s|[àa]|das|pelas)\s+)?\b([01]?\d|2[0-3])\s*h(?:\s*([0-5]\d))?\b/i)
  const timeHit = hm.hit ?? hOnly?.hit ?? null
  if (timeHit)
  {
    const parsed = clock(Number(timeHit[1]), Number(timeHit[2] ?? 0))
    if (parsed)
    {
      time = parsed.time
      horaMinutos = parsed.horaMinutos
      explicitClock = true
      rest = hm.hit ? hm.rest : (hOnly?.rest ?? rest)
    }
  }
  if (time == null)
  {
    for (const p of PERIOD_RULES)
    {
      const found = take(rest, p.re)
      if (!found.hit) continue
      time = p.time
      horaMinutos = p.horaMinutos
      rest = found.rest
      break
    }
  }

  let date: string | null = null
  let dateLabel: string | null = null
  let saidDate = false
  const explicita = lerDataExplicita(rest, today)
  if (explicita)
  {
    date = explicita.date
    dateLabel = explicita.label
    saidDate = true
    rest = explicita.rest
  }
  for (const rel of saidDate ? [] : RELATIVE)
  {
    const found = take(rest, rel.re)
    if (!found.hit) continue
    date = shiftIso(today, rel.days)
    dateLabel = rel.label
    saidDate = true
    rest = found.rest
    break
  }

  const weekdayCodes: string[] = []
  const weekdayLabels: string[] = []
  for (const rule of DAY_RULES)
  {
    const found = take(rest, rule.re)
    if (!found.hit) continue
    if (!weekdayCodes.includes(rule.code))
    {
      weekdayCodes.push(rule.code)
      weekdayLabels.push(rule.label)
    }
    rest = found.rest
    // a mesma regra pode aparecer uma vez; "seg seg" é ruído, a primeira basta
  }

  const weekdays = WEEK_ORDER.filter((code) => weekdayCodes.includes(code))
  const rrule = weekdays.length > 0 ? `FREQ=WEEKLY;BYDAY=${weekdays.join(',')}` : null
  if (!saidDate && weekdays.length > 0) date = nextWeekday(today, ref, weekdays)

  let intervalDays: number | null = null
  if (weekdays.length === 0)
  {
    const cadaDias = take(rest, /(?:^|\s)a cada\s+(\d{1,3})\s*dias?(?=\s|$|[,.])/i)
    const deEmDias = cadaDias.hit ? null : take(rest, /(?:^|\s)de\s+(\d{1,3})\s+em\s+\1\s*dias?(?=\s|$|[,.])/i)
    const cadaSemanas = cadaDias.hit || deEmDias?.hit ? null : take(rest, /(?:^|\s)a cada\s+(\d{1,2})\s*semanas?(?=\s|$|[,.])/i)
    if (cadaDias.hit)
    {
      const n = Number(cadaDias.hit[1])
      if (n >= 1 && n <= 365)
      {
        intervalDays = n
        rest = cadaDias.rest
      }
    }
    else if (deEmDias?.hit)
    {
      const n = Number(deEmDias.hit[1])
      if (n >= 1 && n <= 365)
      {
        intervalDays = n
        rest = deEmDias.rest
      }
    }
    else if (cadaSemanas?.hit)
    {
      const w = Number(cadaSemanas.hit[1])
      if (w >= 1 && w <= 52)
      {
        intervalDays = w * 7
        rest = cadaSemanas.rest
      }
    }
  }

  // Intenção de compra/pagamento: aceita valor inteiro sem "reais"/vírgula (depois de tirar hora, data e duração)
  const temIntencaoCompra = INTENCAO_COMPRA.test(rest)
  if (amountCents == null && temIntencaoCompra)
  {
    const bareMoney = take(
      rest,
      /(?<!\bdia\s)(?<!n[º°]\s)(?<!#)\b(\d{1,3}(?:\.\d{3})+|\d{1,6})\b(?!\s*(?:x|vezes|itens|unidades|p[aã]es|pessoas|dias|semanas|meses|horas|min)\b)/i,
    )
    if (bareMoney.hit)
    {
      const reais = Number((bareMoney.hit[1] ?? '0').replace(/\./g, ''))
      if (Number.isFinite(reais) && reais > 0)
      {
        amountCents = reais * 100
        rest = bareMoney.rest
      }
    }
  }

  const gastoSemValor = amountCents == null && (
    GASTO_DIRETO.test(rest)
    || (!saidDate && weekdays.length === 0 && time == null && !ACAO_COMPRAR.test(rest) && GASTO_CONTEXTO.test(rest))
  )
  const tipoSugerido: EntradaTipo = amountCents != null || gastoSemValor ? 'gasto' : 'tarefa'
  const tambemTarefa = tipoSugerido === 'tarefa' || ACAO_TAREFA_COMPRA.test(rest)
  const tambemGasto = amountCents != null || temIntencaoCompra

  if (!saidDate && weekdays.length === 0 && tipoSugerido === 'tarefa')
  {
    const nowMin = ref.getHours() * 60 + ref.getMinutes()
    if (explicitClock && horaMinutos != null && horaMinutos < nowMin)
    {
      date = shiftIso(today, 1)
      dateLabel = 'Amanhã'
      saidDate = true
    }
    else
    {
      date = today
    }
  }

  const tituloBruto = cleanTitle(rest)
  // "pagar conta" sem valor ainda é algo a fazer: o verbo fica
  const pagarDepois = amountCents == null && /\bpagar\b/i.test(tituloBruto)
  const tituloBase = tipoSugerido === 'gasto' && !pagarDepois ? limparTituloGasto(tituloBruto) : tituloBruto
  const titulo = tituloBase || (tipoSugerido === 'gasto' ? 'Gasto' : 'Tarefa')

  const chips: EntradaChip[] = []
  if (time) chips.push({ id: 'time', label: time })
  if (saidDate && dateLabel) chips.push({ id: 'date', label: dateLabel })
  if (weekdays.length > 0)
  {
    const labels = WEEK_ORDER
      .map((code) => DAY_RULES.find((rule) => rule.code === code)?.label)
      .filter((label): label is string => typeof label === 'string' && weekdayLabels.includes(label))
    chips.push({ id: 'repeat', label: labels.join(' · ') })
  }
  else if (intervalDays != null)
  {
    chips.push({ id: 'repeat', label: intervalDays === 1 ? 'A cada 1 dia' : `A cada ${intervalDays} dias` })
  }
  if (durationMin != null) chips.push({ id: 'duration', label: `${durationMin} min` })
  if (amountCents != null) chips.push({ id: 'money', label: brlLabel(amountCents) })
  if (link)
  {
    const rotulo = linkKind === 'image' ? 'Imagem' : rotuloHost(link)
    chips.push({ id: 'link', label: rotulo })
  }

  return {
    tipoSugerido,
    tambemTarefa,
    tambemGasto,
    titulo,
    date,
    time,
    horaMinutos,
    amountCents,
    rrule,
    weekdays,
    intervalDays,
    durationMin,
    link,
    linkKind,
    chips,
  }
}

export type DespejoItem = EntradaLida & {
  linha: string
  /** Entra no checklist da última linha acima que não é subtarefa. */
  subtarefa: boolean
  /** Como a linha aparece quando vira item de checklist: "comprar queijo" vira "queijo". */
  passo: string
}

const INTENCAO_COMPRA = /\b(?:comprar|comprei|pagar|paguei|gastar|gastei|custou|mercado|supermercado|presente|boleto|fatura|pix|aluguel|farm[aá]cia|uber|lanche)\b/i
const GASTO_DIRETO = /\b(?:comprei|paguei|gastei|custou)\b/i
const GASTO_CONTEXTO = /\b(?:pagar|gastar|mercado|supermercado|presente|boleto|fatura)\b/i
const ACAO_COMPRAR = /\bcomprar\b/i
const ACAO_TAREFA_COMPRA = /\b(?:comprar|pagar|gastar|tenho\s+que|preciso|vou)\b/i

function limparTituloGasto(raw: string): string
{
  const limpo = cleanTitle(
    raw.replace(
      /^(?:(?:eu\s+)?(?:tenho\s+que|preciso|vou|quero)\s+)?(?:gastar|gastei|pagar|paguei|comprar|comprei|custou)\s+(?:(?:no|na|nos|nas|com|em|de|do|da|dos|das|pro|pra|para|um|uma)\s+)?/i,
      '',
    ),
  )
  return limpo || raw
}

const CLAUSULA_INDEPENDENTE = /^(?:(?:amanh[aã]|hoje|ontem|depois de amanh[aã])\s+|(?:tenho\s+que|preciso|vou|quero|lembrar|comprar|comprei|pagar|paguei|gastar|gastei|ligar|ir|fazer|ver|ler|mercado|farm[aá]cia|uber)\b)/i
const PREFIXO_OBJETO_PREP = /^((?:(?:amanh[aã]|hoje|depois de amanh[aã])\s+)?(?:(?:tenho\s+que|preciso|vou)\s+)?(?:comprar|pagar|gastar|levar|entregar|fazer|buscar|mandar|enviar|ligar)\s+(?:(?:o|a|os|as|um|uma)\s+)?[^\s,]+(?:\s+[^\s,]+){0,2})\s+(do|da|dos|das|de|pro|pra|para)\s+(.+)$/i
const PREFIXO_VERBO = /^((?:(?:amanh[aã]|hoje|depois de amanh[aã])\s+)?(?:(?:tenho\s+que|preciso|vou)\s+)?(?:comprar|pagar|gastar|levar|buscar|fazer))\s+(.+)$/i
const COMECA_PREP = /^(?:do|da|dos|das|de|pro|pra|para)\s+/i
const SO_DATA_INICIO = /^(?:hoje|amanh[aã]|ontem|depois de amanh[aã]|\d{1,2}\/\d{1,2}(?:\/\d{4})?)\s*,/i

function expandirListaVirgula(seg: string): string[]
{
  if (!/,\s+/.test(seg) || SO_DATA_INICIO.test(seg)) return [seg]
  const porVirgula = seg.split(/,\s+/).map((p) => p.trim()).filter(Boolean)
  if (porVirgula.length < 2) return [seg]

  const partes: string[] = []
  porVirgula.forEach((parte, idx) =>
  {
    if (idx === porVirgula.length - 1 && /\s+e\s+/i.test(parte))
    {
      const sub = parte.split(/\s+e\s+/i).map((s) => s.trim()).filter(Boolean)
      partes.push(...sub)
    }
    else
    {
      partes.push(parte)
    }
  })

  const primeira = partes[0] ?? ''
  const resto = partes.slice(1)

  const mObj = PREFIXO_OBJETO_PREP.exec(primeira)
  if (mObj)
  {
    const base = mObj[1]!.trim()
    const prep = mObj[2]!.trim()
    return [
      primeira,
      ...resto.map((item) =>
      {
        if (CLAUSULA_INDEPENDENTE.test(item)) return item
        if (COMECA_PREP.test(item)) return `${base} ${item}`
        return `${base} ${prep} ${item}`
      }),
    ]
  }

  const mVerbo = PREFIXO_VERBO.exec(primeira)
  if (mVerbo)
  {
    const verbo = mVerbo[1]!.trim()
    return [
      primeira,
      ...resto.map((item) => (CLAUSULA_INDEPENDENTE.test(item) ? item : `${verbo} ${item}`)),
    ]
  }

  return partes
}

// `\b` falha depois de letra acentuada, por isso o fim da palavra é explícito
const LUGAR = '(?:(?:super|hiper)?mercado|mercadinho|feira|hortifruti|sacol[aã]o|padaria|a[cç]ougue|farm[aá]cia|drogaria|atacad[aã]o|papelaria|shopping|compras)(?=\\s|$|[,.:;])'
const TEM_LUGAR = new RegExp(`(?:^|\\s)${LUGAR}`, 'i')
const IDA = new RegExp(
  '^(?:(?:tenho\\s+que|preciso|vou|quero|lembrar\\s+de)\\s+)?'
  + '((?:passar|ir|dar\\s+um\\s+pulo|dar\\s+uma\\s+passada)\\s+(?:no|na|ao|à|a|pro|pra|(?:para|at[eé])\\s+[oa])\\s+|fazer\\s+(?:(?:o|a|as)\\s+)?)?'
  + `${LUGAR}(?:\\s+(?:do|da|de|perto)\\s+\\S+(?:\\s+\\S+){0,3})?$`,
  'i',
)
// "compra do mês" é nome, não ordem de comprar
const COMPRAR = '(?:comprar|compra(?!\\s+d[aeo]))(?=\\s|:|$)'
const LIGA_COMPRA = '(?:(?:e|pra|para)\\s+)?(?:(?:depois|l[aá]|tamb[eé]m)\\s+)?'
const CORTE_IDA = new RegExp(`\\s*(?:[,:](?!\\d)\\s*(?:${LIGA_COMPRA}(?=${COMPRAR}))?|\\s${LIGA_COMPRA}(?=${COMPRAR}))`, 'i')
const COMECA_COMPRAR = new RegExp(`^${COMPRAR}\\s*:?\\s*(?:(?:o|a|os|as)\\s+)?`, 'i')
const MARCADOR_LISTA = /^[\s\-*•]+/
const INFINITIVO = /^(?!a[cç][uú]car|colher|talher)\S{2,}[aei]r(?:\s|$)/i
const COMPROMISSO = /^(?:academia|dentista|m[eé]dic[oa]|consulta|exame|reuni[aã]o|aula|prova|escola|faculdade|trabalho|banco|correios?|igreja|anivers[aá]rio|festa|show|viagem|treino|terapia)(?=\s|$)/i

function semComprar(linha: string): string
{
  return cleanTitle(linha.replace(MARCADOR_LISTA, '').replace(COMECA_COMPRAR, ''))
}

function comecaComVerbo(texto: string): boolean
{
  return CLAUSULA_INDEPENDENTE.test(texto) || INFINITIVO.test(texto)
}

function pareceItem(texto: string): boolean
{
  return texto.length > 0
    && texto.split(/\s+/).length <= 5
    && !comecaComVerbo(texto)
    && !COMPROMISSO.test(texto)
    && !TEM_LUGAR.test(texto)
}

/** Vírgulas e "e" de uma lista de compras. "lavar e passar roupa" continua inteiro. */
function separarCompras(texto: string): string[]
{
  return texto.split(/,(?!\d)\s*/).flatMap((parte) =>
  {
    const saida: string[] = []
    for (const pedaco of parte.trim().replace(/^e\s+/i, '').split(/\s+e\s+/i))
    {
      const anterior = saida[saida.length - 1]
      if (anterior == null || pareceItem(semComprar(anterior)) || CLAUSULA_INDEPENDENTE.test(pedaco)) saida.push(pedaco)
      else saida[saida.length - 1] = `${anterior} e ${pedaco}`
    }
    return saida
  }).filter(Boolean)
}

type Segmento = { linha: string; bloco: number; abreLista: boolean }

/** "passar no mercado, comprar queijo e banana" vira a ida e os itens. Sem ida no começo, devolve nulo. */
function separarIda(seg: string, ref: Date): { partes: string[]; abreLista: boolean } | null
{
  const frase = SO_DATA_INICIO.test(seg) ? seg.replace(',', ' ') : seg
  const corte = CORTE_IDA.exec(frase)
  const ida = corte ? frase.slice(0, corte.index) : frase
  if (!IDA.test(parseEntrada(ida, ref).titulo)) return null
  const resto = corte ? frase.slice(corte.index + corte[0].length) : ''
  // "ir no mercado e comprar" com os itens nas linhas de baixo
  const soVerbo = resto !== '' && semComprar(resto) === ''
  return { partes: soVerbo ? [ida] : [ida, ...separarCompras(resto)], abreLista: soVerbo || corte?.[0].trim() === ':' }
}

function splitDespejoSegmentos(text: string, ref: Date): Segmento[]
{
  const urls: string[] = []
  const protegido = text.replace(/https?:\/\/[^\s]+/gi, (match) =>
  {
    const limpo = match.replace(/[.;]+$/g, '')
    const sobra = match.slice(limpo.length)
    const idx = urls.push(limpo) - 1
    return `__URL_${idx}__${sobra}`
  })
  let naLista = false
  return protegido
    .split(/\r?\n|;\s*|\.\s+/)
    .map((parte) => parte.replace(/__URL_(\d+)__/g, (_, i) => urls[Number(i)] ?? '').trim())
    .filter((linha) => linha.length > 0)
    .flatMap((linha, bloco) =>
    {
      const ida = separarIda(linha, ref)
      const continua = !ida && naLista && COMECA_COMPRAR.test(linha)
      naLista = Boolean(ida) || continua
      const partes = ida?.partes ?? (continua ? separarCompras(linha) : expandirListaVirgula(linha))
      return partes.map((parte, i) => ({ linha: parte, bloco, abreLista: i === 0 && Boolean(ida?.abreLista) }))
    })
}

const SO_QUANDO = new Set<EntradaChipId>(['date', 'time', 'repeat'])

/**
 * Compra depois de uma ida ("passar no mercado") vira subtarefa dela.
 * Item com valor próprio, horário de outra coisa ou outro lugar fica solto.
 * Nome sem verbo só entra na mesma frase da ida ou depois que a lista abriu (dois pontos ou "comprar").
 */
function agruparCompras(itens: DespejoItem[], segmentos: Segmento[], ref: Date): DespejoItem[]
{
  const grupos: DespejoItem[][] = []
  let grupo: DespejoItem[] | null = null
  let blocoIda = -1
  let temVerboIda = false
  let aberta = false
  let seguida = false

  itens.forEach((item, i) =>
  {
    const seg = segmentos[i]!
    const ida = IDA.exec(item.titulo)
    if (ida)
    {
      grupo = [item]
      grupos.push(grupo)
      blocoIda = seg.bloco
      temVerboIda = Boolean(ida[1])
      aberta = seg.abreLista
      seguida = true
      return
    }

    const pai = grupo?.[0]
    const mesmaFrase = seg.bloco === blocoIda
    const texto = semComprar(item.linha)
    const explicita = COMECA_COMPRAR.test(item.linha.replace(MARCADOR_LISTA, ''))
    const lido = parseEntrada(texto, ref)
    // "comprar 2 leites": o número é quantidade, não preço
    const temValor = lido.amountCents != null || (item.amountCents != null && !/^\d/.test(texto))
    const quando = lido.chips.length > 0
    const herdaQuando = quando
      && mesmaFrase
      && (explicita || aberta)
      && lido.chips.every((c) => SO_QUANDO.has(c.id))
      && !pai?.chips.some((c) => SO_QUANDO.has(c.id))
    const entra = pai
      && (explicita ? mesmaFrase || seguida : seguida && (aberta || (mesmaFrase && temVerboIda)))
      && !temValor
      && (!quando || herdaQuando)
      && !comecaComVerbo(texto)
      && pareceItem(lido.titulo)

    if (!grupo || !pai || !entra)
    {
      grupos.push([item])
      seguida = false
      if (!mesmaFrase) grupo = null
      return
    }

    if (herdaQuando)
    {
      Object.assign(pai, {
        date: lido.date,
        time: lido.time,
        horaMinutos: lido.horaMinutos,
        rrule: lido.rrule,
        weekdays: lido.weekdays,
        chips: [...lido.chips, ...pai.chips],
      })
    }
    if (grupo.length === 1)
    {
      Object.assign(pai, {
        titulo: pai.titulo.charAt(0).toUpperCase() + pai.titulo.slice(1),
        tipoSugerido: 'tarefa',
        tambemTarefa: true,
        tambemGasto: pai.amountCents != null,
        date: pai.date ?? localTodayIso(ref),
      })
    }
    grupo.push({
      ...item,
      ...(item.amountCents != null
        ? {
          titulo: cleanTitle(item.linha),
          tipoSugerido: 'tarefa' as const,
          date: item.date ?? localTodayIso(ref),
          amountCents: null,
          chips: item.chips.filter((c) => c.id !== 'money'),
        }
        : {}),
      subtarefa: true,
      passo: lido.titulo,
    })
    aberta = aberta || explicita
    seguida = true
  })

  return grupos.flat()
}

/** Agrupa itens que não vieram do parser local. Cada item conta como uma linha. */
export function agruparItensDespejo(itens: (EntradaLida & { linha: string })[], ref = new Date()): DespejoItem[]
{
  return agruparCompras(
    itens.map((item) => ({ ...item, subtarefa: false, passo: semComprar(item.linha) })),
    itens.map((item, bloco) => ({ linha: item.linha, bloco, abreLista: false })),
    ref,
  )
}

/**
 * Várias coisas, por linha, ponto final, ponto e vírgula ou lista com vírgulas. Cada trecho passa por `parseEntrada`.
 * A lista é plana: as subtarefas vêm logo depois da tarefa delas.
 */
export function parseDespejo(text: string, ref = new Date()): DespejoItem[]
{
  const segmentos = splitDespejoSegmentos(text, ref)
  const itens = segmentos.map(({ linha }) => ({ linha, subtarefa: false, passo: semComprar(linha), ...parseEntrada(linha, ref) }))
  return agruparCompras(itens, segmentos, ref)
}

export type DespejoLinha = { chave: string; item: DespejoItem }

/**
 * Monta tarefa + subtarefas para a prévia e para salvar.
 * `pais` guarda a escolha da pessoa: chave da tarefa de cima, ou nulo para soltar.
 * Se a tarefa de cima saiu da lista, os itens dela voltam a ser linhas soltas.
 */
export function montarDespejo<T extends DespejoLinha>(
  linhas: T[],
  pais: Record<string, string | null> = {},
  fora: ReadonlySet<string> = new Set(),
): { linha: T; filhos: T[] }[]
{
  const paiDe = new Map<string, string | null>()
  let ultima: string | null = null
  for (const { chave, item } of linhas)
  {
    const escolhido = pais[chave]
    paiDe.set(chave, escolhido !== undefined ? escolhido : item.subtarefa ? ultima : null)
    if (!item.subtarefa) ultima = chave
  }
  const raiz = (chave: string): string =>
  {
    const pai = paiDe.get(chave)
    return pai == null || fora.has(pai) ? chave : raiz(pai)
  }
  const vivas = linhas.filter((l) => !fora.has(l.chave))
  return vivas
    .filter((l) => raiz(l.chave) === l.chave)
    .map((linha) => ({ linha, filhos: vivas.filter((l) => l !== linha && raiz(l.chave) === linha.chave) }))
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function isoValido(y: number, m: number, d: number): string | null
{
  const dt = new Date(y, m - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * `2026-12-18`, `18/12/2026`, `18/12`, `dia 18` ou `18 de dezembro`. Sem ano, vale o ano corrente;
 * se isso cair mais de 60 dias atrás, vale o ano seguinte ("dia 18" sem mês: o próximo dia 18).
 */
const NOMES_MES = '(janeiro|jan|fevereiro|fev|mar[cç]o|mar|abril|abr|maio|mai|junho|jun|julho|jul|agosto|ago|setembro|set|outubro|out|novembro|nov|dezembro|dez)'
const DIA_MES_RE = new RegExp(`(?:^|\\s)(?:(?:no|para o|pro|at[eé] o)\\s+)?(?:dia\\s+)?(\\d{1,2})\\s+de\\s+${NOMES_MES}(?=\\s|$|[,.])`, 'i')
const SO_DIA_RE = /(?:^|\s)(?:(?:no|para o|pro|at[eé] o)\s+)?dia\s+(\d{1,2})(?=\s|$|[,.])/i

function mesDoNome(nome: string): number | null
{
  const n = nome.toLowerCase().replace('ç', 'c').slice(0, 3)
  const i = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'].indexOf(n)
  return i >= 0 ? i + 1 : null
}

function lerDataExplicita(source: string, today: string): { date: string; label: string; rest: string } | null
{
  const iso = take(source, /\b(\d{4})-(\d{2})-(\d{2})\b/)
  const br = iso.hit ? null : take(source, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/)
  let date: string | null = null
  let rest = source
  if (iso.hit)
  {
    date = isoValido(Number(iso.hit[1]), Number(iso.hit[2]), Number(iso.hit[3]))
    rest = iso.rest
  }
  else if (br?.hit)
  {
    const d = Number(br.hit[1])
    const m = Number(br.hit[2])
    const anoAtual = Number(today.slice(0, 4))
    if (br.hit[3]) date = isoValido(Number(br.hit[3]), m, d)
    else
    {
      date = isoValido(anoAtual, m, d)
      if (date && date < shiftIso(today, -60)) date = isoValido(anoAtual + 1, m, d)
    }
    rest = br.rest
  }
  else
  {
    // "dia 08", "no dia 8 de janeiro", "8 de jan": sem mês, é o próximo dia com esse número
    const porExtenso = take(source, DIA_MES_RE)
    const soDia = porExtenso.hit ? null : take(source, SO_DIA_RE)
    const hit = porExtenso.hit ?? soDia?.hit ?? null
    if (hit)
    {
      const d = Number(hit[1])
      const anoAtual = Number(today.slice(0, 4))
      const mesAtual = Number(today.slice(5, 7))
      const mes = porExtenso.hit ? mesDoNome(hit[2] ?? '') : null
      if (mes)
      {
        date = isoValido(anoAtual, mes, d)
        if (date && date < today) date = isoValido(anoAtual + 1, mes, d)
      }
      else if (!porExtenso.hit)
      {
        date = isoValido(anoAtual, mesAtual, d)
        if (!date || date < today)
        {
          const proximo = mesAtual === 12 ? [anoAtual + 1, 1] : [anoAtual, mesAtual + 1]
          date = isoValido(proximo[0]!, proximo[1]!, d)
        }
      }
      if (date) rest = (porExtenso.hit ? porExtenso.rest : soDia?.rest) ?? source
    }
  }
  if (!date) return null
  return { date, label: `${Number(date.slice(8, 10))} ${MESES[Number(date.slice(5, 7)) - 1]}`, rest }
}

function rotuloHost(url: string): string
{
  const semProtocolo = url.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
  const host = semProtocolo.split('/')[0] ?? 'Link'
  return host.length > 28 ? `${host.slice(0, 26)}...` : host
}
