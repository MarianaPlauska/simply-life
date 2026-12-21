import { useEffect, useMemo, useRef, useState } from 'react'
import
{
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import
{
  localTodayIso,
  parseDespejo,
  parseEntrada,
  montarDespejo,
  isoMonthsFrom,
  lerDinheiroDump,
  marcasDeAviso,
  stampListTag,
  sugerirAvisos,
  tomDoLimite,
  type AvisoOpcaoId,
  type AvisoPreferencias,
  type AvisoSugestao,
  type DinheiroDump,
  type DespejoItem,
  type EntradaChipId,
  type EntradaLida,
  type EntradaTipo,
} from '@simply-life/shared'
import { Modal } from '../../ui/Modal'
import { CloseButton, PrimaryButton, SubNavTabs, Text } from '../../ui'
import { Opcao } from '../../ui/Opcao'
import { Icon, type IconName } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useCaptureStore, type CaptureKind } from '../../store/captureStore'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { useNotesStore } from '../../store/notesStore'
import { hapticLight } from '../../lib/haptics'
import { friendlyError } from '../../lib/friendlyError'
import { organizarTextoDump } from '../../lib/dumpOrganizeApi'
import { useWorkspace } from '../../layout/useWorkspace'
import { GastoForm, gastoVazio, type GastoRascunho } from './GastoForm'
import { FolhaNativa } from './FolhaNativa'
import { useMonthProjection } from '../finance/FinanceForecastCards'
import { useKanbanListsStore } from '../../store/kanbanListsStore'
import { useFinanceExtrasStore } from '../../store/financeExtrasStore'
import { ensureAvisoPermission } from '../../lib/pushNotifications'
import { guardarEscolhaAviso, lerPreferenciasAviso, preferenciasAvisoEmCache } from '../../lib/avisoPreferencias'
import { AvisoPergunta } from './AvisoPergunta'

type Modo = 'despejar' | EntradaTipo
/** receita, conta e fatura só aparecem no Dump: a linha de dinheiro vai direto para o lugar certo das Finanças */
type TipoDump = EntradaTipo | 'ambos' | 'receita' | 'conta' | 'fatura'

const MODOS: { id: Modo; label: string }[] = [
  { id: 'despejar', label: 'Dump' },
  { id: 'tarefa', label: 'Tarefa' },
  { id: 'gasto', label: 'Gasto' },
  { id: 'nota', label: 'Nota' },
]

const DIAS = [
  { code: 'MO', label: 'Seg' },
  { code: 'TU', label: 'Ter' },
  { code: 'WE', label: 'Qua' },
  { code: 'TH', label: 'Qui' },
  { code: 'FR', label: 'Sex' },
  { code: 'SA', label: 'Sáb' },
  { code: 'SU', label: 'Dom' },
] as const

const DURACOES = [15, 30, 45, 60, 90]

type Painel = 'data' | 'hora' | 'duracao' | 'repetir' | 'contexto' | null

type Manual = {
  date?: string | null
  time?: string | null
  duration?: number | null
  weekdays?: string[] | null
}

let ultimaGravacao: { chave: string; em: number } | null = null

function tipoAberto(kind: CaptureKind): EntradaTipo
{
  if (kind === 'expense') return 'gasto'
  if (kind === 'note') return 'nota'
  return 'tarefa'
}

function modosDoKind(kind: CaptureKind): { id: Modo; label: string }[]
{
  if (kind === 'task')
  {
    return [
      { id: 'tarefa', label: 'Tarefa' },
      { id: 'despejar', label: 'Dump' },
    ]
  }
  if (kind === 'note') return [{ id: 'nota', label: 'Nota' }]
  if (kind === 'expense') return [{ id: 'gasto', label: 'Gasto' }]
  return MODOS
}

/** Altura do teclado. No navegador usa visualViewport; no nativo, o evento do teclado. */
function useTeclado(): number
{
  const [altura, setAltura] = useState(0)

  useEffect(() =>
  {
    if (Platform.OS === 'web')
    {
      const vv = typeof window !== 'undefined' ? window.visualViewport : null
      if (!vv) return
      const medir = () =>
      {
        const sobra = window.innerHeight - vv.height - vv.offsetTop
        setAltura(Math.max(0, Math.round(sobra)))
      }
      medir()
      vv.addEventListener('resize', medir)
      vv.addEventListener('scroll', medir)
      return () =>
      {
        vv.removeEventListener('resize', medir)
        vv.removeEventListener('scroll', medir)
      }
    }

    const mostrar = Keyboard.addListener('keyboardDidShow', (e) =>
    {
      setAltura(Math.round(e.endCoordinates?.height ?? 0))
    })
    const esconder = Keyboard.addListener('keyboardDidHide', () => setAltura(0))
    return () =>
    {
      mostrar.remove()
      esconder.remove()
    }
  }, [])

  return altura
}

function shiftIso(iso: string, days: number): string
{
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m ?? 1) - 1, (d ?? 1) + days)
  return localTodayIso(dt)
}

function rotuloData(iso: string, hoje: string): string
{
  if (iso === hoje) return 'Hoje'
  if (iso === shiftIso(hoje, 1)) return 'Amanhã'
  if (iso === shiftIso(hoje, 2)) return 'Depois de amanhã'
  if (iso === shiftIso(hoje, -1)) return 'Ontem'
  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  const dia = Number(iso.slice(8, 10))
  const mes = Number(iso.slice(5, 7)) - 1
  return `${dia} ${meses[mes] ?? ''}`
}

function chaveLinha(i: number, linha: string): string
{
  return `${i}:${linha}`
}

function tiposPermitidosDump(tiposOk: EntradaTipo[]): TipoDump[]
{
  const podeAmbos = tiposOk.includes('tarefa') && tiposOk.includes('gasto')
  const lista: TipoDump[] = []
  if (tiposOk.includes('tarefa')) lista.push('tarefa')
  if (podeAmbos) lista.push('ambos')
  if (tiposOk.includes('gasto')) lista.push('gasto', 'receita', 'conta')
  if (tiposOk.includes('nota')) lista.push('nota')
  return lista.length > 0 ? lista : ['tarefa']
}

const TIPOS_DINHEIRO: TipoDump[] = ['gasto', 'ambos', 'receita', 'conta', 'fatura']

function proximoTipoDump(atual: TipoDump, permitidos: TipoDump[]): TipoDump
{
  const lista = permitidos.length > 0 ? permitidos : (['tarefa'] as TipoDump[])
  const i = lista.indexOf(atual)
  return lista[(i + 1) % lista.length] ?? 'tarefa'
}

function rotuloTipoDump(tipo: TipoDump): string
{
  if (tipo === 'ambos') return 'Tarefa + Gasto'
  if (tipo === 'gasto') return 'Gasto'
  if (tipo === 'receita') return 'Receita'
  if (tipo === 'conta') return 'Conta a pagar'
  if (tipo === 'fatura') return 'Fatura paga'
  if (tipo === 'nota') return 'Nota'
  return 'Tarefa'
}

function centavosDeTexto(raw: string): number | null
{
  const trimmed = raw.trim().replace(/^r\$\s*/i, '')
  if (!trimmed) return null
  const normalized = trimmed.includes(',')
    ? trimmed.replace(/\./g, '').replace(',', '.')
    : trimmed
  const limpo = normalized.replace(/[^\d.]/g, '')
  if (!limpo) return null
  const n = Number(limpo)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

function horaParaMinutos(time: string | null): number | null
{
  if (!time) return null
  const [h, m] = time.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  return h * 60 + m
}

/** Horários escolhidos para a pergunta de aviso (as recomendadas, se a pessoa não mexeu). */
function avisosEscolhidos(sug: AvisoSugestao | null, escolha: AvisoOpcaoId[] | undefined): string[]
{
  if (!sug) return []
  const ids = escolha ?? sug.sugeridas
  return sug.opcoes.filter((o) => ids.includes(o.id)).map((o) => o.at)
}

function aplicar(base: EntradaLida, hide: Set<EntradaChipId>, manual: Manual, hoje: string)
{
  const weekdays = manual.weekdays !== undefined ? manual.weekdays : (hide.has('repeat') ? [] : base.weekdays)
  const rrule = weekdays && weekdays.length > 0
    ? `FREQ=WEEKLY;BYDAY=${weekdays.join(',')}`
    : null
  const intervalDays = (!weekdays || weekdays.length === 0) && !hide.has('repeat') ? (base.intervalDays ?? null) : null
  const time = manual.time !== undefined ? manual.time : (hide.has('time') ? null : base.time)
  let date = manual.date !== undefined
    ? manual.date
    : hide.has('date')
      ? (rrule ? base.date : null)
      : base.date
  let autoAmanha = false
  if (
    manual.time != null
    && manual.date === undefined
    && !hide.has('date')
    && !base.chips.some((c) => c.id === 'date')
    && (!weekdays || weekdays.length === 0)
  )
  {
    const mins = horaParaMinutos(manual.time)
    const now = new Date()
    const nowMin = now.getHours() * 60 + now.getMinutes()
    if (mins != null && mins < nowMin)
    {
      date = shiftIso(hoje, 1)
      autoAmanha = true
    }
  }
  const duration = manual.duration !== undefined
    ? manual.duration
    : (hide.has('duration') ? null : base.durationMin)
  const cents = hide.has('money') ? null : base.amountCents
  const link = hide.has('link') ? null : base.link
  const linkKind = hide.has('link') ? null : base.linkKind
  return {
    date,
    autoAmanha,
    time,
    duration,
    weekdays: weekdays ?? [],
    rrule,
    intervalDays,
    cents,
    titulo: base.titulo,
    link,
    linkKind,
  }
}

function BotaoLinha({ icone, rotulo, onPress }: { icone: IconName; rotulo: string; onPress: () => void })
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={onPress}
      style={({ pressed }) => ({ width: 40, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
    >
      <Icon name={icone} size={18} color={colors.inkMuted} />
    </Pressable>
  )
}

export function NovaEntradaSheet()
{
  const { colors, space } = useTheme()
  const insets = useSafeAreaInsets()
  const teclado = useTeclado()
  const { height: janela, width: largura } = useWindowDimensions()
  const projection = useMonthProjection()
  // tablet: folha centralizada, com largura de leitura
  const { layout } = useWorkspace()
  const central = layout.folhaCentral
  const open = useCaptureStore((s) => s.open)
  const kind = useCaptureStore((s) => s.kind)
  const studio = useCaptureStore((s) => s.studio)
  const seedLancamento = useCaptureStore((s) => s.seedLancamento)
  const seedExpense = useCaptureStore((s) => s.seedExpense)
  const closeCapture = useCaptureStore((s) => s.closeCapture)
  const isGuest = useAuthStore((s) => s.isGuest)
  const addTask = useDataStore((s) => s.addTask)
  const addExpenseFromText = useDataStore((s) => s.addExpenseFromText)
  const addCardSpend = useDataStore((s) => s.addCardSpend)
  const addContaFixa = useDataStore((s) => s.addContaFixa)
  const addContaAPagar = useDataStore((s) => s.addContaAPagar)
  const payCardInvoice = useDataStore((s) => s.payCardInvoice)
  const financeCards = useDataStore((s) => s.financeCards)
  const createNote = useNotesStore((s) => s.create)
  const updateNote = useNotesStore((s) => s.update)

  const [text, setText] = useState('')
  const [locked, setLocked] = useState<EntradaTipo | null>(null)
  const [modoLock, setModoLock] = useState<Modo | null>(null)
  const [tipoLinha, setTipoLinha] = useState<Record<string, TipoDump>>({})
  const [valorLinha, setValorLinha] = useState<Record<string, string>>({})
  const [fora, setFora] = useState<Set<string>>(() => new Set())
  const [pais, setPais] = useState<Record<string, string | null>>({})
  const [hide, setHide] = useState<Set<EntradaChipId>>(() => new Set())
  const [manual, setManual] = useState<Manual>({})
  const [painel, setPainel] = useState<Painel>(null)
  const [horaRascunho, setHoraRascunho] = useState('')
  const [receita, setReceita] = useState(false)
  const [contexto, setContexto] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [organizados, setOrganizados] = useState<DespejoItem[] | null>(null)
  const [organizando, setOrganizando] = useState(false)
  const [avisoOrganizar, setAvisoOrganizar] = useState<string | null>(null)
  const [snap, setSnap] = useState<'meio' | 'alto'>('meio')
  const [gasto, setGasto] = useState<GastoRascunho>(() => gastoVazio(localTodayIso()))
  const [pastaId, setPastaId] = useState<string | null>(null)
  const [passos, setPassos] = useState<string[]>([])
  const [focoPasso, setFocoPasso] = useState<number | null>(null)
  const passoRefs = useRef<(TextInput | null)[]>([])
  /** escolha da pessoa na pergunta de aviso, por linha do Dump (chave) ou 'tarefa' */
  const [avisoEscolha, setAvisoEscolha] = useState<Record<string, AvisoOpcaoId[]>>({})
  const [prefsAviso, setPrefsAviso] = useState<AvisoPreferencias>(() => preferenciasAvisoEmCache())
  const pastas = useKanbanListsStore((s) => s.lists)
  const hidratarPastas = useKanbanListsStore((s) => s.hydrate)

  const legadoGasto = open && studio && kind === 'expense'

  useEffect(() =>
  {
    if (!open || legadoGasto) return
    setText('')
    setLocked(null)
    setModoLock(kind === 'dump' ? 'despejar' : null)
    setTipoLinha({})
    setValorLinha({})
    setFora(new Set())
    setPais({})
    setHide(new Set())
    setManual({})
    setPainel(null)
    setHoraRascunho('')
    setReceita(seedLancamento === 'receita')
    setContexto('')
    setSaving(false)
    setError(null)
    setOrganizados(null)
    setOrganizando(false)
    setAvisoOrganizar(null)
    setSnap('meio')
    setGasto(
      seedExpense
        ? {
            ...gastoVazio(localTodayIso()),
            titulo: seedExpense.titulo ?? '',
            categoria: seedExpense.categoria ?? 'outros',
            cents: seedExpense.cents ?? null,
            receita: seedLancamento === 'receita',
          }
        : gastoVazio(localTodayIso()),
    )
    setPastaId(null)
    setPassos([])
    setFocoPasso(null)
    setAvisoEscolha({})
    void lerPreferenciasAviso().then(setPrefsAviso)
    hidratarPastas()
  }, [open, legadoGasto, seedLancamento, seedExpense, kind, hidratarPastas])

  useEffect(() =>
  {
    if (focoPasso == null) return
    passoRefs.current[focoPasso]?.focus()
    setFocoPasso(null)
  }, [focoPasso, passos.length])

  const novoPasso = (depois: number) =>
  {
    setPassos((atual) => [...atual.slice(0, depois + 1), '', ...atual.slice(depois + 1)])
    setFocoPasso(depois + 1)
  }

  const hoje = localTodayIso()
  const base = useMemo(() => parseEntrada(text, new Date()), [text])
  const despejoLocal = useMemo(() => parseDespejo(text, new Date()), [text])
  const cartoes = useMemo(() => (financeCards ?? []).map((c) => ({ id: c.id, nome: c.nome })), [financeCards])
  const despejo = organizados ?? despejoLocal
  const efetivo = useMemo(() => aplicar(base, hide, manual, hoje), [base, hide, manual, hoje])
  const aberto = tipoAberto(kind)
  const modos = modosDoKind(kind)
  const tiposOk = modos.map((m) => m.id).filter((id): id is EntradaTipo => id !== 'despejar')
  const tiposDumpOk = tiposPermitidosDump(tiposOk)
  const podeAmbos = tiposDumpOk.includes('ambos')
  const tipoBruto: EntradaTipo = locked ?? (efetivo.cents != null && tiposOk.includes('gasto') ? 'gasto' : aberto)
  const tipo: EntradaTipo = tiposOk.includes(tipoBruto) ? tipoBruto : (tiposOk[0] ?? 'tarefa')
  const modoLockOk = modoLock && modos.some((m) => m.id === modoLock) ? modoLock : null
  const modo: Modo = modoLockOk ?? (despejo.length > 1 && modos.some((m) => m.id === 'despejar') ? 'despejar' : tipo)
  const linhasDespejo = despejo.map((item, i) => ({ item, chave: chaveLinha(i, item.linha) }))
  const gruposVivos = montarDespejo(linhasDespejo, pais, fora).map(({ linha: { item, chave }, filhos }) =>
  {
    // "recebi 3500 dia 5", "paguei o nubank 1200": a linha de dinheiro vai para o lugar certo das Finanças
    const dinheiro: DinheiroDump | null = filhos.length === 0 && tiposOk.includes('gasto')
      ? lerDinheiroDump(item.linha, { cards: cartoes })
      : null
    // com subtarefas, a linha precisa ser tarefa; o valor dos itens soma nela
    const tiposLinha: TipoDump[] = filhos.length > 0
      ? tiposDumpOk.filter((t) => t === 'tarefa' || t === 'ambos')
      : dinheiro?.kind === 'fatura' ? [...tiposDumpOk, 'fatura'] : tiposDumpOk
    const valores = [item, ...filhos.map((f) => f.item)].flatMap((it) => it.amountCents ?? [])
    const centsLido = valores.length > 0 ? valores.reduce((a, b) => a + b, 0) : (dinheiro?.cents ?? null)
    const sugeridoBase: TipoDump = podeAmbos && (filhos.length > 0 ? centsLido != null : item.tambemTarefa && item.tambemGasto)
      ? 'ambos'
      : filhos.length === 0 && tiposOk.includes(item.tipoSugerido)
        ? item.tipoSugerido
        : 'tarefa'
    const sugerido: TipoDump = dinheiro && dinheiro.kind !== 'gasto'
      ? dinheiro.kind
      : dinheiro?.kind === 'gasto' && sugeridoBase === 'tarefa' && dinheiro.cents != null
        ? 'gasto'
        : sugeridoBase
    const escolhido = tipoLinha[chave]
    const tipoItem: TipoDump = escolhido && tiposLinha.includes(escolhido) ? escolhido : sugerido
    const centsEfetivo = centavosDeTexto(valorLinha[chave] ?? '') ?? centsLido
    // compromisso com data ("médico dia 08"): o SunFy pergunta se lembra antes
    const aviso = tipoItem === 'tarefa' || tipoItem === 'ambos'
      ? sugerirAvisos({
          texto: item.linha,
          titulo: item.titulo || item.linha,
          date: item.date ?? (item.horaMinutos != null ? hoje : null),
          horaMinutos: item.horaMinutos,
          preferencias: prefsAviso,
          ia: item.avisoIa ?? null,
        })
      : null
    return { item, chave, filhos, tiposLinha, tipoItem, centsLido, centsEfetivo, aviso, dinheiro }
  })

  const larga = largura >= 768 || central
  const fracao = snap === 'alto' ? 0.92 : 0.55
  const alturaFolha = Math.round(Math.max(280, (janela - teclado) * fracao))
  const tomLimite = tomDoLimite((gasto.cents ?? 0) / 100, Math.max(0, projection.sobra))
  const horaTarefa = horaParaMinutos(efetivo.time)
  const avisoTarefa = tipo === 'tarefa' && text.trim()
    ? sugerirAvisos({
        texto: text,
        titulo: efetivo.titulo || text,
        date: efetivo.date ?? (horaTarefa != null ? hoje : null),
        horaMinutos: horaTarefa,
        preferencias: prefsAviso,
      })
    : null

  const fechar = () =>
  {
    if (saving) return
    closeCapture()
  }
  const fecharRef = useRef(fechar)
  fecharRef.current = fechar
  const snapRef = useRef(snap)
  snapRef.current = snap
  const alca = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gesto) =>
      {
        if (gesto.dy < -28)
        {
          setSnap('alto')
          return
        }
        if (gesto.dy > 64)
        {
          if (snapRef.current === 'alto') setSnap('meio')
          else fecharRef.current()
        }
      },
    }),
  ).current

  if (!open || legadoGasto) return null

  const chips: { id: EntradaChipId; label: string }[] = []
  if (efetivo.time) chips.push({ id: 'time', label: efetivo.time })
  if (efetivo.date && (base.chips.some((c) => c.id === 'date') || manual.date || efetivo.autoAmanha))
  {
    chips.push({ id: 'date', label: rotuloData(efetivo.date, hoje) })
  }
  if (efetivo.weekdays.length > 0)
  {
    const label = DIAS.filter((d) => efetivo.weekdays.includes(d.code)).map((d) => d.label).join(' · ')
    chips.push({ id: 'repeat', label })
  }
  else if (efetivo.intervalDays)
  {
    chips.push({ id: 'repeat', label: `A cada ${efetivo.intervalDays}d` })
  }
  if (efetivo.duration) chips.push({ id: 'duration', label: `${efetivo.duration} min` })
  if (efetivo.cents != null)
  {
    const reais = Math.floor(efetivo.cents / 100)
    const cent = String(efetivo.cents % 100).padStart(2, '0')
    chips.push({ id: 'money', label: `R$ ${reais},${cent}` })
  }
  if (efetivo.link)
  {
    const rotulo = base.chips.find((c) => c.id === 'link')?.label ?? 'Link'
    chips.push({ id: 'link', label: rotulo })
  }

  const tirar = (id: EntradaChipId) =>
  {
    setHide((atual) => new Set(atual).add(id))
    setManual((atual) =>
    {
      if (id === 'time') return { ...atual, time: null }
      if (id === 'date') return { ...atual, date: null }
      if (id === 'repeat') return { ...atual, weekdays: [] }
      if (id === 'duration') return { ...atual, duration: null }
      return atual
    })
  }
  const valorDe = (id: EntradaChipId) => chips.find((c) => c.id === id)?.label ?? null

  const alternarPainel = (id: Painel) =>
  {
    setPainel((atual) => (atual === id ? null : id))
    if (id === 'hora') setHoraRascunho(efetivo.time ?? '')
  }

  const organizarTexto = async () =>
  {
    if (!text.trim() || organizando) return
    setOrganizando(true)
    setAvisoOrganizar(null)
    setError(null)
    try
    {
      const res = await organizarTextoDump(text, { isGuest })
      setOrganizados(res.items)
      setTipoLinha({})
      setValorLinha({})
      setFora(new Set())
      setPais({})
      if (res.notice) setAvisoOrganizar(res.notice)
    }
    finally
    {
      setOrganizando(false)
    }
  }

  const metaDespejo = (item: DespejoItem, tipoItem: TipoDump, centsEfetivo: number | null, dinheiro: DinheiroDump | null): string | null =>
  {
    const partes: string[] = []
    const ehDinheiro = TIPOS_DINHEIRO.includes(tipoItem)
    if (ehDinheiro && centsEfetivo != null)
    {
      const reais = Math.floor(centsEfetivo / 100)
      const cent = String(centsEfetivo % 100).padStart(2, '0')
      partes.push(`R$ ${reais},${cent}`)
    }
    if (tipoItem === 'fatura' && centsEfetivo == null) partes.push('valor da fatura aberta')
    if (dinheiro?.card && (tipoItem === 'gasto' || tipoItem === 'fatura')) partes.push(dinheiro.card.nome)
    const dia = ehDinheiro && tipoItem !== 'ambos' && dinheiro ? dinheiro.data : item.date
    if (tipoItem !== 'nota' && dia && dia !== hoje)
    {
      partes.push(tipoItem === 'conta' ? `vence ${rotuloData(dia, hoje)}` : rotuloData(dia, hoje))
    }
    if ((tipoItem === 'tarefa' || tipoItem === 'ambos') && item.time)
    {
      partes.push(item.time)
    }
    return partes.length > 0 ? partes.join(' · ') : null
  }

  const salvarLinha = async (
    item: EntradaLida,
    tipoItem: TipoDump,
    frase: string,
    centsEfetivo: number | null,
    checklist: string[],
    avisos: string[] = [],
    dinheiro: DinheiroDump | null = null,
  ) =>
  {
    const titulo = (item.titulo || frase).trim()
    const tituloGasto = dinheiro?.titulo || titulo.replace(/^(?:comprar|pagar|gastar)\s+/i, '').trim() || titulo
    const data = tipoItem === 'nota' ? null : (item.date ?? hoje)
    // "recebi 3500 dia 5" escrito no dia 20 é o dia 5 que passou (lerDinheiroDump já resolveu)
    const dataDinheiro = dinheiro?.data ?? data ?? hoje
    const valor = centsEfetivo != null && centsEfetivo > 0 ? centsEfetivo / 100 : 0
    if (tipoItem === 'tarefa' || tipoItem === 'ambos')
    {
      const marcas = [
        item.rrule ? `RRULE:${item.rrule}` : '',
        !item.rrule && item.intervalDays ? `INTERVALO_DIAS:${item.intervalDays}` : '',
        item.durationMin ? `DUR:${item.durationMin}` : '',
        item.link
          ? `${item.linkKind === 'image' ? 'IMG' : 'LINK'}:${item.link}`
          : '',
        ...marcasDeAviso(avisos),
      ].filter(Boolean)
      await addTask(titulo, isGuest, marcas.length ? marcas.join('\n') : undefined, {
        dataVencimento: data,
        horaMinutos: item.horaMinutos,
        ...(item.durationMin ? { estimativaMinutos: item.durationMin } : {}),
        checklist,
      })
      if (tipoItem === 'ambos')
      {
        const res = await addExpenseFromText(`${tituloGasto} ${valor.toFixed(2).replace('.', ',')}`, isGuest, {
          lido: { titulo: tituloGasto, valor },
          data: data ?? hoje,
          tipo: 'despesa',
        })
        if (!res.ok) throw new Error(res.error || 'Não foi possível salvar o gasto')
      }
      return
    }
    if (tipoItem === 'fatura' && dinheiro?.card)
    {
      // quita a fatura: não vira gasto novo, senão as compras do cartão contariam duas vezes
      const res = await payCardInvoice(dinheiro.card.id, isGuest, { valor: valor > 0 ? valor : undefined, data: dataDinheiro })
      if (!res.ok) throw new Error(`${dinheiro.card.nome}: ${res.error || 'não foi possível pagar a fatura'}`)
      return
    }
    if (tipoItem === 'conta')
    {
      const res = await addContaAPagar({
        titulo: tituloGasto,
        valor,
        vencimento: dinheiro?.data ?? data ?? hoje,
        categoria: dinheiro?.categoria ?? null,
      }, isGuest)
      if (!res.ok) throw new Error(res.error || 'Não foi possível salvar a conta')
      return
    }
    if (tipoItem === 'gasto' && dinheiro?.card && dinheiro.kind === 'gasto')
    {
      const res = await addCardSpend(dinheiro.card.id, valor, tituloGasto, isGuest, {
        data: dataDinheiro,
        categoria: dinheiro.categoria,
      })
      if (!res.ok) throw new Error(res.error || 'Não foi possível salvar no cartão')
      return
    }
    if (tipoItem === 'gasto' || tipoItem === 'receita' || tipoItem === 'fatura')
    {
      const receita = tipoItem === 'receita'
      const res = await addExpenseFromText(`${tituloGasto} ${valor.toFixed(2).replace('.', ',')}`, isGuest, {
        lido: { titulo: tituloGasto, valor },
        data: dataDinheiro,
        tipo: receita ? 'receita' : 'despesa',
        ...(dinheiro ? { categoria: dinheiro.categoria } : {}),
        ...(receita ? { formaPagamento: 'pix' as const } : {}),
      })
      if (!res.ok) throw new Error(res.error || (receita ? 'Não foi possível salvar a receita' : 'Não foi possível salvar o gasto'))
      return
    }
    const row = await createNote('diario')
    if (!row) throw new Error('Não foi possível guardar a nota')
    await updateNote(row.id, { titulo: titulo.slice(0, 80), conteudo: frase })
  }

  const salvar = async () =>
  {
    if (saving) return
    if (modo === 'despejar')
    {
      if (gruposVivos.length === 0)
      {
        setError('Escreva uma coisa por linha.')
        return
      }
      setSaving(true)
      setError(null)
      try
      {
        const avisosPorLinha = gruposVivos.map((row) => avisosEscolhidos(row.aviso, avisoEscolha[row.chave]))
        // a permissão de notificação é pedida aqui, quando a pessoa aceitou um aviso
        if (avisosPorLinha.some((a) => a.length > 0)) await ensureAvisoPermission()
        for (const [i, row] of gruposVivos.entries())
        {
          await salvarLinha(row.item, row.tipoItem, row.item.linha, row.centsEfetivo, row.filhos.map((f) => f.item.passo), avisosPorLinha[i], row.dinheiro)
          const escolha = avisoEscolha[row.chave]
          if (row.aviso && escolha) await guardarEscolhaAviso(row.aviso.categoria, escolha)
        }
        hapticLight()
        closeCapture()
      }
      catch (e)
      {
        setError(friendlyError(e, 'Falha ao salvar'))
        setSaving(false)
      }
      return
    }

    if (modo === 'gasto')
    {
      const temValor = gasto.cents != null && gasto.cents > 0
      const temTitulo = Boolean(gasto.titulo.trim() || gasto.nota.trim())
      if (!temValor && !temTitulo)
      {
        setError('Informe o valor ou o que foi o gasto.')
        return
      }
      const tituloGasto = (gasto.titulo || gasto.nota || (gasto.receita ? 'Receita' : 'Gasto')).trim()
      const valor = temValor ? (gasto.cents ?? 0) / 100 : 0
      const divisao = !gasto.receita && gasto.dividirPessoa.trim() && (gasto.dividirValorCents ?? 0) > 0
        ? {
            pessoa: gasto.dividirPessoa.trim(),
            valorOutro: Math.round(((gasto.dividirValorCents ?? 0) / 100) * 100) / 100,
            quitado: false,
          }
        : undefined
      setSaving(true)
      setError(null)
      try
      {
        if (gasto.cartao && gasto.cardId)
        {
          const n = Math.max(1, gasto.parcelas || 1)
          const cada = Math.round((valor / n) * 100) / 100
          const grupo = n > 1 ? `g-${Date.now().toString(36)}` : undefined
          for (let i = 0; i < n; i++)
          {
            const tituloParcela = n > 1 ? `${tituloGasto} ${i + 1}/${n}` : tituloGasto
            const res = await addCardSpend(gasto.cardId, cada, tituloParcela, isGuest, {
              data: isoMonthsFrom(gasto.data, i),
              categoria: gasto.categoria,
              folderId: gasto.folderId ?? undefined,
              grupoParcela: grupo,
            })
            if (!res.ok)
            {
              setError(res.error || 'Não foi possível salvar no cartão')
              setSaving(false)
              return
            }
            if (divisao)
            {
              const parcelaOutro = Math.round((divisao.valorOutro / n) * 100) / 100
              const topTx = useDataStore.getState().finance[0]
              if (topTx && parcelaOutro > 0)
              {
                useFinanceExtrasStore.getState().bindTxExtras(topTx.id, {
                  divisao: { ...divisao, valorOutro: parcelaOutro },
                })
              }
            }
          }
        }
        else
        {
          const res = await addExpenseFromText(`${tituloGasto} ${valor.toFixed(2).replace('.', ',')}`, isGuest, {
            lido: { titulo: tituloGasto, valor },
            data: gasto.data,
            tipo: gasto.receita ? 'receita' : 'despesa',
            categoria: gasto.categoria,
            folderId: gasto.folderId ?? undefined,
            formaPagamento: 'debito',
            accountId: gasto.accountId ?? undefined,
            divisao,
          })
          if (!res.ok)
          {
            setError(res.error || 'Não foi possível salvar')
            setSaving(false)
            return
          }
        }
        if (gasto.fixa && !gasto.receita && valor > 0)
        {
          const dia = Number(gasto.data.slice(8, 10))
          await addContaFixa({
            nome: tituloGasto,
            valor,
            categoria: gasto.categoria,
            diaVencimento: Number.isFinite(dia) ? dia : undefined,
            isGuest,
          })
        }
        hapticLight()
        closeCapture()
      }
      catch (e)
      {
        setError(friendlyError(e, 'Falha ao salvar'))
        setSaving(false)
      }
      return
    }

    const titulo = efetivo.titulo.trim()
    const frase = text.trim()
    if (!frase)
    {
      setError('Escreva a entrada.')
      return
    }
    const data = tipo === 'nota' ? null : (efetivo.date ?? hoje)
    const chave = `${tipo}|${titulo.toLowerCase()}|${data ?? ''}|${efetivo.time ?? ''}|${efetivo.cents ?? ''}`
    const agora = Date.now()
    if (ultimaGravacao && ultimaGravacao.chave === chave && agora - ultimaGravacao.em < 4000)
    {
      setError('Essa entrada acabou de ser salva.')
      return
    }
    setSaving(true)
    setError(null)
    try
    {
      if (tipo === 'tarefa')
      {
        const avisos = avisosEscolhidos(avisoTarefa, avisoEscolha.tarefa)
        if (avisos.length > 0) await ensureAvisoPermission()
        if (avisoTarefa && avisoEscolha.tarefa) await guardarEscolhaAviso(avisoTarefa.categoria, avisoEscolha.tarefa)
        const marcas = [
          ...marcasDeAviso(avisos),
          efetivo.rrule ? `RRULE:${efetivo.rrule}` : '',
          !efetivo.rrule && efetivo.intervalDays ? `INTERVALO_DIAS:${efetivo.intervalDays}` : '',
          efetivo.duration ? `DUR:${efetivo.duration}` : '',
          efetivo.link
            ? `${efetivo.linkKind === 'image' ? 'IMG' : 'LINK'}:${efetivo.link}`
            : '',
          contexto.trim(),
          pastaId ? stampListTag('', pastaId) : '',
        ].filter(Boolean)
        await addTask(titulo, isGuest, marcas.length ? marcas.join('\n') : undefined, {
          dataVencimento: data,
          horaMinutos: horaParaMinutos(efetivo.time),
          ...(efetivo.duration ? { estimativaMinutos: efetivo.duration } : {}),
          checklist: passos,
        })
      }
      else if (tipo === 'gasto')
      {
        const valor = (efetivo.cents ?? 0) / 100
        const res = await addExpenseFromText(`${titulo} ${valor.toFixed(2).replace('.', ',')}`, isGuest, {
          lido: { titulo, valor },
          data: data ?? hoje,
          tipo: receita ? 'receita' : 'despesa',
        })
        if (!res.ok)
        {
          setError(res.error || 'Não foi possível salvar o gasto')
          setSaving(false)
          return
        }
      }
      else
      {
        const row = await createNote('diario')
        if (!row)
        {
          setError('Não foi possível guardar a nota')
          setSaving(false)
          return
        }
        await updateNote(row.id, { titulo: titulo.slice(0, 80), conteudo: frase })
      }
      ultimaGravacao = { chave, em: agora }
      hapticLight()
      closeCapture()
    }
    catch (e)
    {
      setError(friendlyError(e, 'Falha ao salvar'))
      setSaving(false)
    }
  }

  const nativa = Platform.OS !== 'web' && !larga
  const folha = (
        <View
          style={{
            backgroundColor: nativa ? 'transparent' : colors.elevated,
            borderTopLeftRadius: nativa ? 0 : 28,
            borderTopRightRadius: nativa ? 0 : 28,
            borderBottomLeftRadius: larga ? 28 : 0,
            borderBottomRightRadius: larga ? 28 : 0,
            paddingHorizontal: larga ? space.lg : space.md,
            paddingTop: larga ? space.lg : 4,
            paddingBottom: larga ? space.lg : Math.max(insets.bottom, 12),
            gap: 12,
            width: '100%',
            maxWidth: larga ? 560 : undefined,
            alignSelf: 'center',
            height: nativa || larga ? undefined : alturaFolha,
            maxHeight: larga ? Math.min(janela * 0.9, Math.max(320, janela - teclado - 24)) : undefined,
          }}
        >
          {nativa || larga ? null : (
            <View
              accessibilityLabel="Arrastar a folha"
              {...alca.panHandlers}
              style={{
                alignSelf: 'center',
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 4,
                  borderRadius: 999,
                  backgroundColor: colors.hairlineStrong,
                }}
              />
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text variant="section" style={{ flex: 1, fontSize: 22 }}>
              Nova entrada
            </Text>
            <CloseButton onPress={fechar} label="Fechar" />
          </View>

          <SubNavTabs
            variant="line"
            tabs={modos}
            value={modo}
            onChange={(id) =>
            {
              setModoLock(id)
              setLocked(id === 'despejar' ? null : id)
              setPainel(null)
            }}
          />

          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0, flexShrink: 1 }}
            contentContainerStyle={{ gap: 12 }}
          >
            {modo === 'gasto' ? (
              <GastoForm
                value={gasto}
                onChange={setGasto}
                mostrarSalario={kind === 'expense' || gasto.receita}
                limite={tomLimite}
              />
            ) : (
            <TextInput
              value={text}
              onChangeText={(next) =>
              {
                setText(next)
                setOrganizados(null)
                setAvisoOrganizar(null)
                setHide(new Set())
                setManual({})
                setError(null)
              }}
              placeholder={modo === 'despejar' ? 'Uma ideia por linha, ponto ou vírgula' : modo === 'nota' ? 'A nota' : 'Tarefa, horário ou valor'}
              placeholderTextColor={colors.inkFaint}
              autoFocus
              multiline
              style={{
                minHeight: modo === 'despejar' && snap === 'alto' ? 140 : 52,
                paddingVertical: 10,
                color: colors.ink,
                fontSize: 18,
                lineHeight: 26,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairlineStrong,
              }}
            />
            )}

            {modo === 'despejar' && text.trim().length > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Text variant="micro" color={colors.inkMuted} style={{ flex: 1 }}>
                  {avisoOrganizar ?? ''}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Organizar texto"
                  disabled={organizando}
                  onPress={() => void organizarTexto()}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    minHeight: 32,
                    justifyContent: 'center',
                    paddingHorizontal: 2,
                    opacity: organizando ? 0.5 : pressed ? 0.7 : 1,
                  })}
                >
                  <Text variant="micro" color={colors.inkMuted}>
                    {organizando ? 'Organizando...' : 'Organizar texto'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {modo === 'despejar' && gruposVivos.length > 0 ? (
              <View>
                {gruposVivos.map((row, idx) =>
                {
                  const { filhos } = row
                  const nome = row.dinheiro && TIPOS_DINHEIRO.includes(row.tipoItem) && row.tipoItem !== 'ambos'
                    ? row.dinheiro.titulo
                    : (row.item.titulo || row.item.linha)
                  const meta = metaDespejo(row.item, row.tipoItem, row.centsEfetivo, row.dinheiro)
                  const pedirValor = TIPOS_DINHEIRO.includes(row.tipoItem) && row.centsLido == null
                  const acima = gruposVivos[idx - 1]
                  const podeJuntar = acima != null && tiposDumpOk.includes('tarefa')
                  return (
                    <View
                      key={row.chave}
                      style={{
                        paddingVertical: 2,
                        borderBottomWidth: idx < gruposVivos.length - 1 ? 1 : 0,
                        borderBottomColor: colors.hairline,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48 }}>
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text variant="body" numberOfLines={2}>{nome}</Text>
                          {meta ? (
                            <Text variant="micro" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                              {meta}
                            </Text>
                          ) : null}
                        </View>
                        {pedirValor ? (
                          <TextInput
                            value={valorLinha[row.chave] ?? ''}
                            onChangeText={(next) =>
                            {
                              setValorLinha((atual) => ({ ...atual, [row.chave]: next }))
                              setError(null)
                            }}
                            placeholder="Valor"
                            placeholderTextColor={colors.inkFaint}
                            keyboardType="decimal-pad"
                            accessibilityLabel={`Valor para ${nome}`}
                            style={{
                              width: 56,
                              minHeight: 44,
                              paddingHorizontal: 2,
                              color: colors.ink,
                              fontSize: 13,
                              textAlign: 'right',
                              fontVariant: ['tabular-nums'],
                            }}
                          />
                        ) : null}
                        {row.tiposLinha.length > 1 ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Tipo ${rotuloTipoDump(row.tipoItem)}. Toque para trocar.`}
                            onPress={() =>
                            {
                              setTipoLinha((atual) => ({
                                ...atual,
                                [row.chave]: proximoTipoDump(row.tipoItem, row.tiposLinha),
                              }))
                              setError(null)
                            }}
                            style={({ pressed }) => ({
                              minHeight: 44,
                              paddingHorizontal: 4,
                              alignItems: 'center',
                              justifyContent: 'center',
                              opacity: pressed ? 0.65 : 1,
                            })}
                          >
                            <Text variant="micro" color={colors.inkMuted}>{rotuloTipoDump(row.tipoItem)}</Text>
                          </Pressable>
                        ) : (
                          <Text variant="micro" color={colors.inkMuted}>{rotuloTipoDump(row.tipoItem)}</Text>
                        )}
                        {podeJuntar ? (
                          <BotaoLinha
                            icone="return-down-forward-outline"
                            rotulo={`Virar subtarefa de ${acima.item.titulo || acima.item.linha}`}
                            onPress={() => setPais((atual) => ({ ...atual, [row.chave]: acima.chave }))}
                          />
                        ) : null}
                        <BotaoLinha
                          icone="close"
                          rotulo={`Tirar ${nome} da lista`}
                          onPress={() => setFora((atual) => new Set(atual).add(row.chave))}
                        />
                      </View>
                      {row.aviso ? (
                        <View style={{ paddingBottom: 8 }}>
                          <AvisoPergunta
                            compacta
                            sugestao={row.aviso}
                            escolhidas={avisoEscolha[row.chave] ?? row.aviso.sugeridas}
                            onChange={(ids) => setAvisoEscolha((atual) => ({ ...atual, [row.chave]: ids }))}
                          />
                        </View>
                      ) : null}
                      {filhos.map((filho) => (
                        <View key={filho.chave} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, paddingLeft: 12 }}>
                          <Icon name="square-outline" size={16} color={colors.inkMuted} />
                          <Text variant="caption" numberOfLines={2} style={{ flex: 1, minWidth: 0, marginLeft: 6 }}>
                            {filho.item.passo}
                          </Text>
                          <BotaoLinha
                            icone="return-up-back-outline"
                            rotulo={`Soltar ${filho.item.passo} da tarefa`}
                            onPress={() => setPais((atual) => ({ ...atual, [filho.chave]: null }))}
                          />
                          <BotaoLinha
                            icone="close"
                            rotulo={`Tirar ${filho.item.passo} da lista`}
                            onPress={() => setFora((atual) => new Set(atual).add(filho.chave))}
                          />
                        </View>
                      ))}
                    </View>
                  )
                })}
              </View>
            ) : null}

            {modo === 'tarefa' && chips.some((c) => c.id === 'money' || c.id === 'link') ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
                {chips.filter((c) => c.id === 'money' || c.id === 'link').map((chip) => (
                  <Pressable
                    key={chip.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Remover ${chip.label}`}
                    onPress={() => tirar(chip.id)}
                    style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.65 : 1 })}
                  >
                    <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>{chip.label}</Text>
                    <Icon name="close" size={14} color={colors.inkMuted} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            {modo === 'tarefa' && avisoTarefa ? (
              <AvisoPergunta
                sugestao={avisoTarefa}
                escolhidas={avisoEscolha.tarefa ?? avisoTarefa.sugeridas}
                onChange={(ids) => setAvisoEscolha((atual) => ({ ...atual, tarefa: ids }))}
              />
            ) : null}

            {modo === 'tarefa' ? (
            <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name="folder" size={18} color={colors.inkMuted} />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPastaId(null)}
                  style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: pastaId ? 0 : 2, borderBottomColor: colors.axel }}
                >
                  <Text variant="caption" color={pastaId ? colors.inkMuted : colors.ink}>Sem pasta</Text>
                </Pressable>
                {pastas.map((p) => (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    onPress={() => setPastaId(p.id)}
                    style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: pastaId === p.id ? 2 : 0, borderBottomColor: colors.axel }}
                  >
                    <Text variant="caption" color={pastaId === p.id ? colors.ink : colors.inkMuted}>{p.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
              {([
                ['data', 'Data', 'calendar', valorDe('date')],
                ['hora', 'Horário', 'time-outline', valorDe('time')],
                ['duracao', 'Duração', 'timer-outline', valorDe('duration')],
                ['repetir', 'Repetir', 'repeat', valorDe('repeat')],
                ['contexto', 'Contexto', 'document-text-outline', contexto.trim() ? 'Contexto' : null],
              ] as const).map(([id, label, icone, valor]) =>
              {
                const aberto = painel === id
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    accessibilityLabel={valor ? `${label}: ${valor}` : label}
                    accessibilityState={{ expanded: aberto }}
                    onPress={() => alternarPainel(id)}
                    style={({ pressed }) => ({
                      minHeight: 44,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      marginBottom: -1,
                      borderBottomWidth: 2,
                      borderBottomColor: aberto ? colors.axel : 'transparent',
                      opacity: pressed ? 0.65 : 1,
                    })}
                  >
                    <Icon name={icone} size={16} color={valor ? colors.ink : colors.inkMuted} />
                    <Text variant="caption" color={valor ? colors.ink : colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                      {valor ?? label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {painel === 'data' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
                {[0, 1, 2].map((dias) =>
                {
                  const iso = shiftIso(hoje, dias)
                  return (
                    <Opcao
                      key={iso}
                      label={rotuloData(iso, hoje)}
                      ativo={efetivo.date === iso}
                      onPress={() => setManual((atual) => ({ ...atual, date: iso }))}
                    />
                  )
                })}
                {valorDe('date') ? <Opcao label="Tirar" ativo={false} onPress={() => tirar('date')} /> : null}
              </View>
            ) : null}

            {painel === 'hora' ? (
              <TextInput
                value={horaRascunho}
                onChangeText={(next) =>
                {
                  setHoraRascunho(next)
                  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(next.trim())
                  if (!m) return
                  const hh = String(Number(m[1])).padStart(2, '0')
                  setManual((atual) => ({ ...atual, time: `${hh}:${m[2]}` }))
                }}
                placeholder="07:00"
                placeholderTextColor={colors.inkFaint}
                keyboardType="numbers-and-punctuation"
                accessibilityLabel="Horário"
                style={{
                  minHeight: 44,
                  color: colors.ink,
                  fontSize: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.hairline,
                  fontVariant: ['tabular-nums'],
                }}
              />
            ) : null}

            {painel === 'duracao' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
                {DURACOES.map((min) => (
                  <Opcao
                    key={min}
                    label={`${min} min`}
                    ativo={efetivo.duration === min}
                    onPress={() => setManual((atual) => ({ ...atual, duration: min }))}
                  />
                ))}
                {valorDe('duration') ? <Opcao label="Tirar" ativo={false} onPress={() => tirar('duration')} /> : null}
              </View>
            ) : null}

            {painel === 'repetir' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
                {DIAS.map((dia) => (
                  <Opcao
                    key={dia.code}
                    label={dia.label}
                    ativo={efetivo.weekdays.includes(dia.code)}
                    onPress={() =>
                    {
                      const atual = new Set(efetivo.weekdays)
                      if (atual.has(dia.code)) atual.delete(dia.code)
                      else atual.add(dia.code)
                      const ordem = DIAS.map((d) => d.code).filter((code) => atual.has(code))
                      setManual((prev) => ({ ...prev, weekdays: ordem }))
                    }}
                  />
                ))}
              </View>
            ) : null}

            {painel === 'contexto' ? (
              <TextInput
                value={contexto}
                onChangeText={setContexto}
                placeholder="Nota curta, se quiser"
                placeholderTextColor={colors.inkFaint}
                accessibilityLabel="Contexto"
                style={{
                  minHeight: 44,
                  color: colors.ink,
                  fontSize: 16,
                  borderBottomWidth: 1,
                  borderBottomColor: colors.hairline,
                }}
              />
            ) : null}

            <View>
              {passos.map((p, i) => (
                <TextInput
                  key={i}
                  ref={(el) => { passoRefs.current[i] = el }}
                  value={p}
                  onChangeText={(next) => setPassos((atual) => atual.map((x, j) => (j === i ? next : x)))}
                  onSubmitEditing={() => (p.trim() ? novoPasso(i) : undefined)}
                  onKeyPress={(e) =>
                  {
                    // apagar numa linha vazia tira a linha
                    if (e.nativeEvent.key !== 'Backspace' || p) return
                    setPassos((atual) => atual.filter((_, j) => j !== i))
                    if (i > 0) setFocoPasso(i - 1)
                  }}
                  submitBehavior="submit"
                  // web (react-native-web 0.19) só entende blurOnSubmit
                  blurOnSubmit={false}
                  returnKeyType="next"
                  placeholder="Passo"
                  placeholderTextColor={colors.inkFaint}
                  accessibilityLabel={`Subtarefa ${i + 1}`}
                  style={{
                    minHeight: 44,
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: colors.hairline,
                    color: colors.ink,
                    fontSize: 15,
                  }}
                />
              ))}
              <Pressable
                accessibilityRole="button"
                onPress={() => novoPasso(passos.length - 1)}
                accessibilityLabel="Adicionar subtarefa"
                style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', opacity: pressed ? 0.65 : 1 })}
              >
                <Icon name="add" size={16} color={colors.inkMuted} />
                <Text variant="caption" color={colors.inkMuted}>
                  Subtarefa
                </Text>
              </Pressable>
            </View>

            {tipo === 'gasto' ? (
              <View style={{ flexDirection: 'row', columnGap: 16 }}>
                {(['despesa', 'receita'] as const).map((id) => (
                  <Opcao
                    key={id}
                    label={id === 'receita' ? 'Receita' : 'Despesa'}
                    ativo={(id === 'receita') === receita}
                    onPress={() => setReceita(id === 'receita')}
                  />
                ))}
              </View>
            ) : null}
            </>
            ) : null}

          </ScrollView>

          {error ? (
            <Text variant="caption" color={colors.danger}>
              {error}
            </Text>
          ) : null}

          <PrimaryButton
            label={modo === 'despejar' ? `Salvar tudo (${gruposVivos.length})` : modo === 'gasto' ? (gasto.receita ? 'Salvar receita' : 'Salvar despesa') : 'Salvar'}
            block
            loading={saving}
            disabled={
              saving
              || (modo === 'despejar'
                ? gruposVivos.length === 0
                : modo === 'gasto'
                  ? !((gasto.cents != null && gasto.cents > 0) || gasto.titulo.trim().length > 0 || gasto.nota.trim().length > 0)
                  : !text.trim())
            }
            onPress={() => void salvar()}
          />
        </View>
  )

  if (nativa) return <FolhaNativa onClose={fechar}>{folha}</FolhaNativa>

  return (
    <Modal visible transparent animationType={central ? 'fade' : 'slide'} onRequestClose={fechar}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: larga ? 'center' : 'flex-end',
          padding: larga ? space.lg : 0,
          paddingBottom: larga ? space.lg : (Platform.OS === 'ios' ? 0 : teclado),
        }}
      >
        <Pressable
          accessibilityLabel="Fechar"
          onPress={fechar}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.overlay }}
        />
        {folha}
      </KeyboardAvoidingView>
    </Modal>
  )
}
