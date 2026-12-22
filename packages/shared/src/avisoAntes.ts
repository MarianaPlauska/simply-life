/**
 * Avisos antes de um compromisso ("tenho médico dia 08" → "te lembro na véspera, dia 7?").
 * Leitura local, sem rede: acha o tipo do compromisso, monta as opções de aviso que ainda
 * cabem no futuro e escolhe as recomendadas (hábito da pessoa > sugestão da IA > regra).
 *
 * O aviso escolhido fica na anotação da tarefa como linha de máquina "AVISO:YYYY-MM-DDTHH:MM"
 * (hora local, mesmo padrão de RRULE: e DUR:). Assim ele sobe com a tarefa para o banco e o app
 * reagenda a notificação ao abrir, mesmo depois de reinstalar ou trocar de celular.
 */
import { addDaysIso, localTodayIso } from './dates'
import { foldText } from './taskPrompt'

export type AvisoOpcaoId = 'semana' | 'vespera' | 'manha' | '2h' | '1h' | '30min' | 'na-hora'

export const AVISO_OPCAO_IDS: AvisoOpcaoId[] = ['semana', 'vespera', 'manha', '2h', '1h', '30min', 'na-hora']

export type AvisoCategoria =
  | 'saude'
  | 'exame'
  | 'viagem'
  | 'prova'
  | 'social'
  | 'trabalho'
  | 'compromisso'
  | 'lembrete'
  /** tarefa comum com data ("pagar boleto amanhã 10h") */
  | 'tarefa'

export type AvisoOpcao = {
  id: AvisoOpcaoId
  /** curto, para a opção na tela ("Véspera, 19h") */
  rotulo: string
  /** hora local do aviso, "YYYY-MM-DDTHH:MM" */
  at: string
}

export type AvisoSugestao = {
  categoria: AvisoCategoria
  opcoes: AvisoOpcao[]
  /** ids pré-marcados na tela; vazio quando a pessoa costuma dispensar */
  sugeridas: AvisoOpcaoId[]
  /** "Médico é sex, 8 jan. Quer que eu te lembre?" */
  pergunta: string
  /** por que essas opções ("Exame pode pedir jejum...") */
  motivo: string
  fonte: 'regra' | 'ia' | 'habito'
}

/** Última escolha da pessoa por tipo de compromisso. Lista vazia = costuma dispensar. */
export type AvisoPreferencias = Partial<Record<AvisoCategoria, AvisoOpcaoId[]>>

/** Sugestão vinda da IA ("Organizar texto"), já validada. */
export type AvisoIa = { ids: AvisoOpcaoId[]; motivo?: string }

const CATEGORIAS: [AvisoCategoria, RegExp][] = [
  ['exame', /\b(exames?|coleta|ultrassom|ultrassonografia|tomografia|ressonancia|endoscopia|colonoscopia|mamografia|hemograma|raio[\s-]?x|eletrocardiograma|check[\s-]?up)\b/],
  ['saude', /\b(medic[oa]|consulta|dentista|terapia|terapeuta|psicolog[oa]|psiquiatra|fisio|fisioterapia|vacina|nutricionista|dermato(?:logista)?|ginecologista|gineco|cardiologista|oftalmo(?:logista)?|ortopedista|pediatra|endocrino(?:logista)?|clinica|cirurgia|procedimento)\b/],
  ['viagem', /\b(voo|viagem|viajar|embarque|aeroporto|rodoviaria|passagem|check[\s-]?in)\b/],
  ['prova', /\b(prova|entrevista|apresentacao|vestibular|enem|concurso|defesa|audiencia|banca|seminario)\b/],
  ['social', /\b(aniversario|niver|festa|casamento|formatura|cha de|show|evento|jantar|almoco com|encontro|batizado|churrasco|happy hour)\b/],
  ['trabalho', /\b(reuniao|call|meet|daily|one[\s-]?on[\s-]?one|1:1|alinhamento)\b/],
  ['compromisso', /\b(cabeleireir[oa]|manicure|barbeiro|depilacao|mecanico|oficina|revisao do carro|vistoria|cartorio|banco|pet ?shop|veterinari[oa]|aula|curso|treino|academia|missa|culto)\b/],
]

const LEMBRETE_RE = /^(?:(?:eu|preciso|tenho que|ei|oi|axel|sunfy)[\s,]+)?(me\s+lembr|lembrar|lembra|lembre|lembrete|nao\s+(?:esquecer|esquece|esqueca|pode esquecer|posso esquecer)|me\s+avis|avisar|avisa)/

/** Tipo do compromisso pelo texto, ou nulo quando é uma tarefa comum ("comprar arroz"). */
export function categoriaDoAviso(texto: string): AvisoCategoria | null
{
  const t = foldText(texto)
  // "me lembra do médico dia 8" é consulta; "me lembra às 22h do remédio" é lembrete na hora
  for (const [cat, re] of CATEGORIAS)
  {
    if (re.test(t)) return cat
  }
  return LEMBRETE_RE.test(t.trim()) ? 'lembrete' : null
}

const pad = (n: number) => String(n).padStart(2, '0')

function isoParts(iso: string): [number, number, number] | null
{
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** "YYYY-MM-DDTHH:MM" de um Date local */
export function avisoAtDe(d: Date): string
{
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Date local de "YYYY-MM-DDTHH:MM", ou nulo se o texto não for um horário válido. */
export function dataDoAviso(at: string): Date | null
{
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(at)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), 0, 0)
  return Number.isNaN(d.getTime()) ? null : d
}

function emMinutos(iso: string, minutos: number): Date | null
{
  const p = isoParts(iso)
  if (!p) return null
  return new Date(p[0], p[1] - 1, p[2], Math.floor(minutos / 60), minutos % 60, 0, 0)
}

const DIA_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const MES_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function horaTexto(minutos: number): string
{
  return `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`
}

/** "hoje", "amanhã" ou "sex, 8 jan" */
export function rotuloDiaAviso(iso: string, ref = new Date()): string
{
  const hoje = localTodayIso(ref)
  if (iso === hoje) return 'hoje'
  if (iso === addDaysIso(hoje, 1)) return 'amanhã'
  const p = isoParts(iso)
  if (!p) return iso
  const d = new Date(p[0], p[1] - 1, p[2])
  return `${DIA_CURTO[d.getDay()]}, ${d.getDate()} ${MES_CURTO[d.getMonth()]}`
}

/** "qui, 7 jan às 19:00" (ou "amanhã às 08:00") */
export function rotuloAviso(at: string, ref = new Date()): string
{
  const d = dataDoAviso(at)
  if (!d) return at
  return `${rotuloDiaAviso(at.slice(0, 10), ref)} às ${horaTexto(d.getHours() * 60 + d.getMinutes())}`
}

function diasEntre(a: string, b: string): number
{
  const pa = isoParts(a)
  const pb = isoParts(b)
  if (!pa || !pb) return 0
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000)
}

/** Quanto antes de agora um aviso precisa estar para valer a pena agendar. */
const FOLGA_MS = 5 * 60 * 1000

/** Opções de aviso que ainda cabem no futuro, na ordem em que aparecem na tela. */
export function opcoesDeAviso(input: {
  date: string
  horaMinutos: number | null
  categoria: AvisoCategoria
  /** a pessoa pediu "me lembra": oferece também o aviso na hora */
  pedido?: boolean
  ref?: Date
}): AvisoOpcao[]
{
  const ref = input.ref ?? new Date()
  const { date, horaMinutos: hora, categoria } = input
  const hoje = localTodayIso(ref)
  const dias = diasEntre(hoje, date)
  const out: AvisoOpcao[] = []
  const add = (id: AvisoOpcaoId, rotulo: string, d: Date | null) =>
  {
    if (!d || d.getTime() <= ref.getTime() + FOLGA_MS) return
    out.push({ id, rotulo, at: avisoAtDe(d) })
  }

  if (dias >= 8) add('semana', '1 semana antes', emMinutos(addDaysIso(date, -7), 9 * 60))
  if (dias >= 1)
  {
    const noite = categoria === 'exame' ? 20 * 60 : 19 * 60
    add('vespera', `Véspera, ${noite / 60}h`, emMinutos(addDaysIso(date, -1), noite))
  }
  if (hora == null || hora >= 10 * 60) add('manha', 'No dia, 8h', emMinutos(date, 8 * 60))
  if (hora != null)
  {
    if (hora >= 2 * 60) add('2h', '2h antes', emMinutos(date, hora - 120))
    if (hora >= 60) add('1h', '1h antes', emMinutos(date, hora - 60))
    if (categoria === 'tarefa' && hora >= 30) add('30min', '30 min antes', emMinutos(date, hora - 30))
    if (categoria === 'lembrete' || categoria === 'tarefa' || input.pedido) add('na-hora', 'Na hora', emMinutos(date, hora))
  }
  // lembrete ou tarefa sem hora: "me lembra amanhã de ligar pro banco" avisa de manhã, às 9h
  if ((categoria === 'lembrete' || categoria === 'tarefa') && hora == null)
  {
    const i = out.findIndex((o) => o.id === 'manha')
    const nove = emMinutos(date, 9 * 60)
    if (i >= 0 && nove) out[i] = { id: 'manha', rotulo: 'No dia, 9h', at: avisoAtDe(nove) }
  }
  return out
}

type Regra = { ids: (hora: boolean, dias: number) => AvisoOpcaoId[]; motivo: string }

const REGRAS: Record<AvisoCategoria, Regra> = {
  saude: {
    ids: (hora) => (hora ? ['vespera', '2h'] : ['vespera', 'manha']),
    motivo: 'Na véspera dá tempo de separar documentos, carteirinha e pedidos.',
  },
  exame: {
    ids: (hora) => (hora ? ['vespera', '2h'] : ['vespera', 'manha']),
    motivo: 'Exame pode pedir jejum ou preparo, então aviso na véspera à noite.',
  },
  viagem: {
    ids: (_hora, dias) => (dias >= 8 ? ['semana', 'vespera'] : ['vespera']),
    motivo: 'Com antecedência dá tempo de conferir documentos e fazer a mala.',
  },
  prova: {
    ids: (hora) => (hora ? ['vespera', '2h'] : ['vespera', 'manha']),
    motivo: 'Na véspera dá para revisar e dormir cedo.',
  },
  social: {
    ids: (_hora, dias) => (dias >= 8 ? ['semana', 'vespera'] : ['vespera']),
    motivo: 'Com antecedência dá tempo de presente, roupa ou resposta.',
  },
  trabalho: {
    ids: (hora) => (hora ? ['1h'] : ['manha']),
    motivo: 'Reunião costuma bastar um aviso perto da hora.',
  },
  compromisso: {
    ids: (hora) => (hora ? ['vespera', '1h'] : ['vespera']),
    motivo: 'Um aviso na véspera ajuda a encaixar o resto do dia.',
  },
  lembrete: {
    ids: (hora) => (hora ? ['na-hora'] : ['manha']),
    motivo: 'Você pediu para lembrar, então aviso no horário.',
  },
  tarefa: {
    ids: (hora) => (hora ? ['30min'] : ['manha']),
    motivo: 'Um aviso perto da hora.',
  },
}

/**
 * Pergunta de aviso para uma tarefa com data, ou nulo quando não cabe
 * (sem data, data passada, ou perto demais para avisar antes).
 * Tarefa comum também pergunta: a pessoa decide se quer aviso.
 */
export function sugerirAvisos(input: {
  /** a frase como a pessoa escreveu (para achar o tipo) */
  texto: string
  titulo: string
  date: string | null
  horaMinutos: number | null
  ref?: Date
  preferencias?: AvisoPreferencias | null
  ia?: AvisoIa | null
}): AvisoSugestao | null
{
  const ref = input.ref ?? new Date()
  if (!input.date || !isoParts(input.date)) return null
  const hoje = localTodayIso(ref)
  if (input.date < hoje) return null
  const categoria = categoriaDoAviso(input.texto) ?? (input.ia && input.ia.ids.length > 0 ? 'compromisso' : 'tarefa')

  const pedido = LEMBRETE_RE.test(foldText(input.texto).trim())
  const opcoes = opcoesDeAviso({ date: input.date, horaMinutos: input.horaMinutos, categoria, pedido, ref })
  if (opcoes.length === 0) return null
  const existe = (id: AvisoOpcaoId) => opcoes.some((o) => o.id === id)

  const regra = REGRAS[categoria]
  let fonte: AvisoSugestao['fonte'] = 'regra'
  let motivo = regra.motivo
  let sugeridas = regra.ids(input.horaMinutos != null, diasEntre(hoje, input.date)).filter(existe)

  const iaIds = (input.ia?.ids ?? []).filter(existe)
  if (iaIds.length > 0)
  {
    sugeridas = iaIds
    fonte = 'ia'
    if (input.ia?.motivo) motivo = input.ia.motivo
  }

  const habito = input.preferencias?.[categoria]
  if (habito)
  {
    const ids = habito.filter(existe)
    if (habito.length === 0)
    {
      sugeridas = []
      fonte = 'habito'
      motivo = 'Da última vez você dispensou esse aviso.'
    }
    else if (ids.length > 0)
    {
      sugeridas = ids
      fonte = 'habito'
      motivo = 'Do jeito que você escolheu da última vez.'
    }
  }

  // nenhuma recomendada coube no tempo que sobra: oferece a mais próxima do compromisso
  if (sugeridas.length === 0 && fonte !== 'habito') sugeridas = [opcoes[opcoes.length - 1]!.id]

  const quando = `${rotuloDiaAviso(input.date, ref)}${input.horaMinutos != null ? ` às ${horaTexto(input.horaMinutos)}` : ''}`
  const pergunta = categoria === 'lembrete'
    ? perguntaDeLembrete(input.titulo)
    : `${nomeDoCompromisso(input.titulo)} é ${quando}. Quer que eu te lembre?`

  return { categoria, opcoes, sugeridas, pergunta, motivo, fonte }
}

const LEAD_COMPROMISSO = /^(?:eu\s+)?(?:tenho|terei|vou ter|preciso ir|tenho que ir|vou|ir)\s+(?:(?:ao|à|a|na|no|pro|pra|para o|para a)\s+)?/i
const LEAD_LEMBRETE = /^(?:(?:ei|oi|sunfy|axel)[\s,]+)?(?:me\s+lembr[ae]r?|lembrar|lembra|lembre|lembrete|n[aã]o\s+(?:esquecer|esquece|esque[cç]a)|me\s+avis[ae]r?|avisar|avisa)\s*:?\s*/i

function maiuscula(t: string): string
{
  return t.charAt(0).toUpperCase() + t.slice(1)
}

/** "tenho médico" → "Médico"; "vou ao dentista" → "Dentista" */
export function nomeDoCompromisso(titulo: string): string
{
  const limpo = titulo.trim().replace(LEAD_COMPROMISSO, '').trim()
  return maiuscula(limpo || titulo.trim() || 'O compromisso')
}

/** "me lembra do remédio" → "Quando eu te aviso do remédio?" */
function perguntaDeLembrete(titulo: string): string
{
  const resto = titulo.trim().replace(LEAD_LEMBRETE, '').trim()
  if (!resto) return 'Quando eu te aviso?'
  const comPreposicao = /^(?:de|do|da|dos|das|que)\s/i.test(resto) ? resto : `de ${resto.charAt(0).toLowerCase()}${resto.slice(1)}`
  return `Quando eu te aviso ${comPreposicao}?`
}

/** Guarda a escolha da pessoa para a próxima sugestão do mesmo tipo. */
export function lembrarPreferenciaAviso(
  prefs: AvisoPreferencias | null | undefined,
  categoria: AvisoCategoria,
  ids: AvisoOpcaoId[],
): AvisoPreferencias
{
  return { ...(prefs ?? {}), [categoria]: AVISO_OPCAO_IDS.filter((id) => ids.includes(id)) }
}

/** Valida a lista de ids vinda de fora (IA, armazenamento). */
export function avisoIdsValidos(raw: unknown): AvisoOpcaoId[]
{
  if (!Array.isArray(raw)) return []
  return AVISO_OPCAO_IDS.filter((id) => raw.includes(id))
}

/** Linhas de máquina para a anotação da tarefa. */
export function marcasDeAviso(ats: string[]): string[]
{
  return [...new Set(ats.filter((a) => dataDoAviso(a)))].sort().map((a) => `AVISO:${a}`)
}

/** Horários de aviso gravados na anotação, em ordem. */
export function avisosDaNota(notas: string | null | undefined): string[]
{
  const out = new Set<string>()
  for (const linha of (notas ?? '').split(/\r?\n/))
  {
    const m = /^AVISO:(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})$/.exec(linha.trim())
    if (m && dataDoAviso(m[1]!)) out.add(m[1]!)
  }
  return [...out].sort()
}

/**
 * Texto da notificação: o título é a tarefa, o corpo diz quando ela é.
 * "Amanhã às 14:00" · "Hoje, em 2h (14:00)" · "Sex, 8 jan, daqui a 7 dias".
 */
export function textoDoAviso(input: {
  at: string
  titulo: string
  date: string | null
  horaMinutos: number | null
}): { title: string; body: string }
{
  const aviso = dataDoAviso(input.at)
  const title = input.titulo.trim() ? nomeDoCompromisso(input.titulo) : 'Lembrete'
  if (!aviso || !input.date) return { title, body: 'Você pediu para lembrar disso agora.' }
  const ref = aviso
  const hora = input.horaMinutos != null ? horaTexto(input.horaMinutos) : null
  const dias = diasEntre(localTodayIso(ref), input.date)
  if (dias <= 0)
  {
    if (hora == null) return { title, body: 'É para hoje. Quando der, um passo já conta.' }
    const falta = (input.horaMinutos ?? 0) - (aviso.getHours() * 60 + aviso.getMinutes())
    if (falta <= 0) return { title, body: `Chegou a hora, ${hora}. Se agora não der, dá para adiar.` }
    if (falta < 60) return { title, body: `Hoje às ${hora}, daqui a ${falta} min.` }
    return { title, body: `Hoje às ${hora}, daqui a ${Math.round(falta / 60)}h. Só para você se organizar.` }
  }
  const dia = rotuloDiaAviso(input.date, ref)
  const Dia = dia.charAt(0).toUpperCase() + dia.slice(1)
  if (dias === 1) return { title, body: `${hora ? `${Dia} às ${hora}` : `É ${dia}`}. Se precisar separar algo, hoje é um bom dia.` }
  return { title, body: `${Dia}${hora ? ` às ${hora}` : ''}, daqui a ${dias} dias. Fica anotado para você não carregar isso de cabeça.` }
}
