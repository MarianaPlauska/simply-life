import { useEffect, useMemo, useState } from 'react'
import
{
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import
{
  localTodayIso,
  parseEntrada,
  type EntradaChipId,
  type EntradaLida,
  type EntradaTipo,
} from '@simply-life/shared'
import { Modal } from '../../ui/Modal'
import { CloseButton, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useCaptureStore, type CaptureKind } from '../../store/captureStore'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { useNotesStore } from '../../store/notesStore'
import { hapticLight } from '../../lib/haptics'
import { friendlyError } from '../../lib/friendlyError'
import { useWorkspace } from '../../layout/useWorkspace'

const TIPOS: { id: EntradaTipo; label: string }[] = [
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

function horaParaMinutos(time: string | null): number | null
{
  if (!time) return null
  const [h, m] = time.split(':').map(Number)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null
  return h * 60 + m
}

function aplicar(base: EntradaLida, hide: Set<EntradaChipId>, manual: Manual, hoje: string)
{
  const weekdays = manual.weekdays !== undefined ? manual.weekdays : (hide.has('repeat') ? [] : base.weekdays)
  const rrule = weekdays && weekdays.length > 0
    ? `FREQ=WEEKLY;BYDAY=${weekdays.join(',')}`
    : null
  const date = manual.date !== undefined
    ? manual.date
    : hide.has('date')
      ? (rrule ? base.date : null)
      : base.date
  const time = manual.time !== undefined ? manual.time : (hide.has('time') ? null : base.time)
  const duration = manual.duration !== undefined
    ? manual.duration
    : (hide.has('duration') ? null : base.durationMin)
  const cents = hide.has('money') ? null : base.amountCents
  const link = hide.has('link') ? null : base.link
  const linkKind = hide.has('link') ? null : base.linkKind
  return {
    date,
    time,
    duration,
    weekdays: weekdays ?? [],
    rrule,
    cents,
    titulo: base.titulo,
    link,
    linkKind,
  }
}

export function NovaEntradaSheet()
{
  const { colors, space } = useTheme()
  const insets = useSafeAreaInsets()
  // tablet: folha centralizada, com largura de leitura
  const { layout } = useWorkspace()
  const central = layout.folhaCentral
  const open = useCaptureStore((s) => s.open)
  const kind = useCaptureStore((s) => s.kind)
  const studio = useCaptureStore((s) => s.studio)
  const seedLancamento = useCaptureStore((s) => s.seedLancamento)
  const closeCapture = useCaptureStore((s) => s.closeCapture)
  const isGuest = useAuthStore((s) => s.isGuest)
  const addTask = useDataStore((s) => s.addTask)
  const addExpenseFromText = useDataStore((s) => s.addExpenseFromText)
  const createNote = useNotesStore((s) => s.create)
  const updateNote = useNotesStore((s) => s.update)

  const [text, setText] = useState('')
  const [locked, setLocked] = useState<EntradaTipo | null>(null)
  const [hide, setHide] = useState<Set<EntradaChipId>>(() => new Set())
  const [manual, setManual] = useState<Manual>({})
  const [painel, setPainel] = useState<Painel>(null)
  const [horaRascunho, setHoraRascunho] = useState('')
  const [receita, setReceita] = useState(false)
  const [contexto, setContexto] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const legadoGasto = open && studio && kind === 'expense'

  useEffect(() =>
  {
    if (!open || legadoGasto) return
    setText('')
    setLocked(null)
    setHide(new Set())
    setManual({})
    setPainel(null)
    setHoraRascunho('')
    setReceita(seedLancamento === 'receita')
    setContexto('')
    setSaving(false)
    setError(null)
  }, [open, legadoGasto, seedLancamento])

  const hoje = localTodayIso()
  const base = useMemo(() => parseEntrada(text, new Date()), [text])
  const efetivo = useMemo(() => aplicar(base, hide, manual, hoje), [base, hide, manual, hoje])
  const aberto = tipoAberto(kind)
  const tipo: EntradaTipo = locked ?? (efetivo.cents != null ? 'gasto' : aberto)

  if (!open || legadoGasto) return null

  const chips: { id: EntradaChipId; label: string }[] = []
  if (efetivo.time) chips.push({ id: 'time', label: efetivo.time })
  if (efetivo.date && (base.chips.some((c) => c.id === 'date') || manual.date))
  {
    chips.push({ id: 'date', label: rotuloData(efetivo.date, hoje) })
  }
  if (efetivo.weekdays.length > 0)
  {
    const label = DIAS.filter((d) => efetivo.weekdays.includes(d.code)).map((d) => d.label).join(' · ')
    chips.push({ id: 'repeat', label })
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

  const fechar = () =>
  {
    if (saving) return
    closeCapture()
  }

  const alternarPainel = (id: Painel) =>
  {
    setPainel((atual) => (atual === id ? null : id))
    if (id === 'hora') setHoraRascunho(efetivo.time ?? '')
  }

  const salvar = async () =>
  {
    const titulo = efetivo.titulo.trim()
    const frase = text.trim()
    if (!frase)
    {
      setError('Escreva a entrada.')
      return
    }
    if (tipo === 'gasto' && (efetivo.cents == null || efetivo.cents <= 0))
    {
      setError('Informe o valor. Ex.: lanche 8,00')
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
        const marcas = [
          efetivo.rrule ? `RRULE:${efetivo.rrule}` : '',
          efetivo.duration ? `DUR:${efetivo.duration}` : '',
          efetivo.link
            ? `${efetivo.linkKind === 'image' ? 'IMG' : 'LINK'}:${efetivo.link}`
            : '',
          contexto.trim(),
        ].filter(Boolean)
        await addTask(titulo, isGuest, marcas.length ? marcas.join('\n') : undefined, {
          dataVencimento: data,
          horaMinutos: horaParaMinutos(efetivo.time),
          ...(efetivo.duration ? { estimativaMinutos: efetivo.duration } : {}),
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

  return (
    <Modal visible transparent animationType={central ? 'fade' : 'slide'} onRequestClose={fechar}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flex: 1,
          justifyContent: central ? 'center' : 'flex-end',
          padding: central ? space.lg : 0,
        }}
      >
        <Pressable
          accessibilityLabel="Fechar"
          onPress={fechar}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.overlay }}
        />
        <View
          style={{
            backgroundColor: colors.elevated,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            borderBottomLeftRadius: central ? 28 : 0,
            borderBottomRightRadius: central ? 28 : 0,
            paddingHorizontal: central ? space.lg : space.md,
            paddingTop: central ? space.lg : 10,
            paddingBottom: central ? space.lg : Math.max(insets.bottom, 12),
            gap: 12,
            width: '100%',
            maxWidth: central ? layout.folhaLargura : undefined,
            alignSelf: 'center',
            maxHeight: central ? '80%' : '88%',
          }}
        >
          {central ? null : (
            <View
              accessibilityLabel="Arrastar para fechar"
              style={{
                alignSelf: 'center',
                width: 36,
                height: 4,
                borderRadius: 999,
                backgroundColor: colors.hairlineStrong,
              }}
            />
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text variant="section" style={{ flex: 1, fontSize: 22 }}>
              Nova entrada
            </Text>
            <CloseButton onPress={fechar} label="Fechar" />
          </View>

          <View
            style={{
              flexDirection: 'row',
              backgroundColor: colors.fill,
              borderRadius: 12,
              padding: 4,
              gap: 4,
            }}
          >
            {TIPOS.map((item) =>
            {
              const ativo = tipo === item.id
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: ativo }}
                  onPress={() =>
                  {
                    setLocked(item.id)
                    setPainel(null)
                  }}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: ativo ? colors.brand : 'transparent',
                  }}
                >
                  <Text variant="label" color={ativo ? colors.onBrand : colors.inkMuted}>
                    {item.label}
                  </Text>
                </Pressable>
              )
            })}
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>
            <TextInput
              value={text}
              onChangeText={(next) =>
              {
                setText(next)
                setHide(new Set())
                setManual({})
                setError(null)
              }}
              placeholder="Tarefa, horário ou valor"
              placeholderTextColor={colors.inkFaint}
              autoFocus
              multiline
              style={{
                minHeight: 52,
                borderRadius: 12,
                paddingHorizontal: 14,
                paddingVertical: 12,
                backgroundColor: colors.fill,
                color: colors.ink,
                fontSize: 16,
                borderWidth: 1,
                borderColor: colors.hairlineStrong,
              }}
            />

            {chips.length > 0 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {chips.map((chip) => (
                  <Pressable
                    key={chip.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Remover ${chip.label}`}
                    onPress={() =>
                    {
                      setHide((atual) => new Set(atual).add(chip.id))
                      setManual((atual) =>
                      {
                        if (chip.id === 'time') return { ...atual, time: null }
                        if (chip.id === 'date') return { ...atual, date: null }
                        if (chip.id === 'repeat') return { ...atual, weekdays: [] }
                        if (chip.id === 'duration') return { ...atual, duration: null }
                        return atual
                      })
                    }}
                    style={{
                      minHeight: 36,
                      paddingHorizontal: 12,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: colors.fill,
                      borderWidth: 1,
                      borderColor: colors.hairlineStrong,
                    }}
                  >
                    <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>{chip.label}  ×</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {([
                ['data', 'Data'],
                ['hora', 'Horário'],
                ['duracao', 'Duração'],
                ['repetir', 'Repetir'],
                ['contexto', 'Contexto'],
              ] as const).map(([id, label]) =>
              {
                const ativo = painel === id
                return (
                  <Pressable
                    key={id}
                    accessibilityRole="button"
                    onPress={() => alternarPainel(id)}
                    style={{
                      minHeight: 44,
                      paddingHorizontal: 14,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: ativo ? colors.brand : colors.fill,
                    }}
                  >
                    <Text variant="caption" color={ativo ? colors.onBrand : colors.ink}>
                      {label}
                    </Text>
                  </Pressable>
                )
              })}
            </View>

            {painel === 'data' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {[0, 1, 2].map((dias) =>
                {
                  const iso = shiftIso(hoje, dias)
                  const label = rotuloData(iso, hoje)
                  return (
                    <Pressable
                      key={label}
                      onPress={() => setManual((atual) => ({ ...atual, date: iso }))}
                      style={{
                        minHeight: 44,
                        paddingHorizontal: 14,
                        borderRadius: 12,
                        justifyContent: 'center',
                        backgroundColor: efetivo.date === iso ? colors.brand : colors.fill,
                      }}
                    >
                      <Text variant="caption" color={efetivo.date === iso ? colors.onBrand : colors.ink}>
                        {label}
                      </Text>
                    </Pressable>
                  )
                })}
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
                style={{
                  minHeight: 48,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  backgroundColor: colors.fill,
                  color: colors.ink,
                  fontSize: 16,
                  borderWidth: 1,
                  borderColor: colors.hairlineStrong,
                  fontVariant: ['tabular-nums'],
                }}
              />
            ) : null}

            {painel === 'duracao' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {DURACOES.map((min) =>
                {
                  const ativo = efetivo.duration === min
                  return (
                    <Pressable
                      key={min}
                      onPress={() => setManual((atual) => ({ ...atual, duration: min }))}
                      style={{
                        minWidth: 64,
                        minHeight: 44,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: ativo ? colors.brand : colors.fill,
                      }}
                    >
                      <Text variant="caption" color={ativo ? colors.onBrand : colors.ink}>
                        {min} min
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            ) : null}

            {painel === 'repetir' ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {DIAS.map((dia) =>
                {
                  const ativo = efetivo.weekdays.includes(dia.code)
                  return (
                    <Pressable
                      key={dia.code}
                      onPress={() =>
                      {
                        const atual = new Set(efetivo.weekdays)
                        if (atual.has(dia.code)) atual.delete(dia.code)
                        else atual.add(dia.code)
                        const ordem = DIAS.map((d) => d.code).filter((code) => atual.has(code))
                        setManual((prev) => ({ ...prev, weekdays: ordem }))
                      }}
                      style={{
                        minWidth: 48,
                        minHeight: 44,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: ativo ? colors.brand : colors.fill,
                      }}
                    >
                      <Text variant="caption" color={ativo ? colors.onBrand : colors.ink}>
                        {dia.label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            ) : null}

            {painel === 'contexto' ? (
              <TextInput
                value={contexto}
                onChangeText={setContexto}
                placeholder="Nota curta, se quiser"
                placeholderTextColor={colors.inkFaint}
                style={{
                  minHeight: 48,
                  borderRadius: 12,
                  paddingHorizontal: 14,
                  backgroundColor: colors.fill,
                  color: colors.ink,
                  fontSize: 16,
                  borderWidth: 1,
                  borderColor: colors.hairlineStrong,
                }}
              />
            ) : null}

            {tipo === 'gasto' ? (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['despesa', 'receita'] as const).map((id) =>
                {
                  const ativo = (id === 'receita') === receita
                  return (
                    <Pressable
                      key={id}
                      onPress={() => setReceita(id === 'receita')}
                      style={{
                        minHeight: 44,
                        paddingHorizontal: 14,
                        borderRadius: 999,
                        justifyContent: 'center',
                        backgroundColor: ativo ? colors.brand : colors.fill,
                      }}
                    >
                      <Text variant="caption" color={ativo ? colors.onBrand : colors.ink}>
                        {id === 'receita' ? 'Receita' : 'Despesa'}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
            ) : null}

            {error ? (
              <Text variant="caption" color={colors.danger}>
                {error}
              </Text>
            ) : null}
          </ScrollView>

          <PrimaryButton
            label="Salvar"
            block
            loading={saving}
            disabled={saving || !text.trim()}
            onPress={() => void salvar()}
          />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
