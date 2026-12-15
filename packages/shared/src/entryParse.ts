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
  durationMin: number | null
  /** Endereço tirado do texto. Imagem quando o caminho termina em foto. */
  link: string | null
  linkKind: 'link' | 'image' | null
  chips: EntradaChip[]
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
  const hm = take(rest, /\b([01]?\d|2[0-3]):([0-5]\d)\b/)
  const hOnly = hm.hit ? null : take(rest, /\b([01]?\d|2[0-3])\s*h(?:\s*([0-5]\d))?\b/i)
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
  const tituloBase = tipoSugerido === 'gasto' ? limparTituloGasto(tituloBruto) : tituloBruto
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
    durationMin,
    link,
    linkKind,
    chips,
  }
}

export type DespejoItem = EntradaLida & { linha: string }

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

function splitDespejoSegmentos(text: string): string[]
{
  const urls: string[] = []
  const protegido = text.replace(/https?:\/\/[^\s]+/gi, (match) =>
  {
    const limpo = match.replace(/[.;]+$/g, '')
    const sobra = match.slice(limpo.length)
    const idx = urls.push(limpo) - 1
    return `__URL_${idx}__${sobra}`
  })
  return protegido
    .split(/\r?\n|;\s*|\.\s+/)
    .map((parte) => parte.replace(/__URL_(\d+)__/g, (_, i) => urls[Number(i)] ?? '').trim())
    .filter((linha) => linha.length > 0)
    .flatMap(expandirListaVirgula)
}

/** Várias coisas, por linha, ponto final, ponto e vírgula ou lista com vírgulas. Cada trecho passa por `parseEntrada`. */
export function parseDespejo(text: string, ref = new Date()): DespejoItem[]
{
  return splitDespejoSegmentos(text).map((linha) => ({ linha, ...parseEntrada(linha, ref) }))
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function isoValido(y: number, m: number, d: number): string | null
{
  const dt = new Date(y, m - 1, d)
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

/**
 * `2026-12-18`, `18/12/2026` ou `18/12`. Sem ano, vale o ano corrente;
 * se isso cair mais de 60 dias atrás, vale o ano seguinte.
 */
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
  if (!date) return null
  return { date, label: `${Number(date.slice(8, 10))} ${MESES[Number(date.slice(5, 7)) - 1]}`, rest }
}

function rotuloHost(url: string): string
{
  const semProtocolo = url.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
  const host = semProtocolo.split('/')[0] ?? 'Link'
  return host.length > 28 ? `${host.slice(0, 26)}...` : host
}
