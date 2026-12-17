import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  billsOnIso,
  detectPurchaseTask,
  formatBRL,
  localTodayIso,
  metaDaTarefa,
  sortByDayTime,
  tarefaNoDia,
  type DayDueBill,
  type FinanceCategory,
  type MobileTask,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { DateField } from '../../ui/DateField'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useCaptureStore } from '../../store/captureStore'
import { useDataStore } from '../../store/dataStore'
import { useDuePaidStore } from '../../store/duePaidStore'
import { KanbanDateStrip, buildDayRange } from '../kanban/KanbanDateStrip'
import { NotaDoDia, TimerToque } from './DiaExtras'
import { TarefaPainel } from './TarefaPainel'
import { PassosInline } from './PassosInline'
import { useWorkspace } from '../../layout/useWorkspace'

type Modo = 'abertas' | 'concluidas'

const ALTURA_TOPO = 200

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function hhmm(min: number | null): string | null
{
  if (min == null) return null
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function diaCurto(iso: string): string
{
  const dia = Number(iso.slice(8, 10))
  const mes = Number(iso.slice(5, 7)) - 1
  return `${dia} ${MESES[mes] ?? ''}`
}

function hostCurto(url: string): string
{
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0] ?? url
}

export function TarefasCalma({
  tasks,
  mode,
  onMode,
}: {
  tasks: MobileTask[]
  mode: Modo
  onMode: (mode: Modo) => void
})
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)
  const toggleTaskDone = useDataStore((s) => s.toggleTaskDone)
  const [passosDe, setPassosDe] = useState<string | null>(null)
  const [busyBill, setBusyBill] = useState<string | null>(null)
  const [compraConcluida, setCompraConcluida] = useState<{ titulo: string; categoria: FinanceCategory } | null>(null)
  const compraTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const fixas = useDataStore((s) => s.contasFixas)
  const bills = useDataStore((s) => s.contasAPagar)
  const cards = useDataStore((s) => s.financeCards)
  const toggleBillPaid = useDataStore((s) => s.toggleBillPaid)
  const hydratePaid = useDuePaidStore((s) => s.hydrate)
  const isPaid = useDuePaidStore((s) => s.isPaid)
  const paidKeys = useDuePaidStore((s) => s.keys)
  const today = localTodayIso()
  const [dayIso, setDayIso] = useState(today)
  // a faixa de dias se recentra na data escolhida no calendário
  const [centro, setCentro] = useState<string | undefined>(undefined)
  const days = useMemo(() => buildDayRange(15, 15, centro), [centro])
  const [buscaData, setBuscaData] = useState(false)
  const irPara = (iso: string) =>
  {
    if (!iso) return
    setCentro(iso === today ? undefined : iso)
    setDayIso(iso)
  }
  const { layout, height } = useWorkspace()
  const lado = layout.listaComDetalhe
  const [selId, setSelId] = useState<string | null>(null)

  useEffect(() =>
  {
    hydratePaid()
  }, [hydratePaid])

  useEffect(() =>
  {
    return () =>
    {
      if (compraTimer.current) clearTimeout(compraTimer.current)
    }
  }, [])

  const concluirTarefa = (task: MobileTask) =>
  {
    const estavaFeita = task.status === 'done'
    void toggleTaskDone(task.id, isGuest)
    if (!estavaFeita)
    {
      const info = detectPurchaseTask(task)
      if (info.isPurchase)
      {
        if (compraTimer.current) clearTimeout(compraTimer.current)
        setCompraConcluida({ titulo: info.sugestaoTitulo, categoria: info.categoria })
        compraTimer.current = setTimeout(() => setCompraConcluida(null), 9000)
      }
    }
  }

  const doDia = useMemo(
    () => tasks.filter((t) => tarefaNoDia(t, dayIso, today)).sort(sortByDayTime),
    [tasks, dayIso, today],
  )
  const abertas = doDia.filter((t) => t.status !== 'done')
  const concluidas = doDia.filter((t) => t.status === 'done')
  const lista = mode === 'concluidas' ? concluidas : abertas
  // tela larga: o detalhe fica ao lado; sem escolha, mostra a primeira do dia
  const escolhida = lado ? (lista.find((t) => t.id === selId) ?? lista[0] ?? null) : null
  const todasContas = useMemo(
    () => billsOnIso(dayIso, fixas, bills, cards, isPaid, today, { includePaid: true }),
    [dayIso, fixas, bills, cards, isPaid, today, paidKeys],
  )
  const contas = useMemo(
    () => (mode === 'concluidas' ? todasContas.filter((c) => Boolean(c.paid)) : todasContas),
    [mode, todasContas],
  )

  const handleToggleBill = async (conta: DayDueBill) =>
  {
    if (busyBill === conta.key) return
    setBusyBill(conta.key)
    try
    {
      await toggleBillPaid(conta, isGuest)
    }
    finally
    {
      setBusyBill((cur) => (cur === conta.key ? null : cur))
    }
  }

  const coluna = (
    <View style={{ gap: space.md, flex: lado ? 3 : undefined, minWidth: 0 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {([
          ['abertas', 'Abertas'],
          ['concluidas', 'Concluídas'],
        ] as const).map(([id, label]) =>
        {
          const ativo = mode === id
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: ativo }}
              onPress={() => onMode(id)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant={ativo ? 'bodyStrong' : 'body'} color={ativo ? colors.ink : colors.inkMuted}>
                {label}
              </Text>
            </Pressable>
          )
        })}
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ir para uma data"
          accessibilityState={{ expanded: buscaData }}
          onPress={() => setBuscaData((v) => !v)}
          style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
        >
          <Icon name="calendar" size={20} color={buscaData ? colors.axel : colors.inkMuted} />
        </Pressable>
      </View>

      {buscaData ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
          <Text variant="label" color={colors.inkMuted}>Data</Text>
          <View style={{ flex: 1 }}>
            <DateField linha label="Ir para a data" value={dayIso} onChange={irPara} />
          </View>
          {dayIso !== today ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => irPara(today)}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
            >
              <Text variant="label" color={colors.axel}>Hoje</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <KanbanDateStrip days={days} selectedIso={dayIso} onSelect={setDayIso} />

      {contas.length > 0 ? (
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
          <Text variant="caption" color={colors.inkMuted}>
            Contas
          </Text>
          {contas.map((conta) =>
          {
            const paga = Boolean(conta.paid)
            const perto = !paga && conta.daysLeft <= 3
            const ocupada = busyBill === conta.key
            return (
              <View
                key={conta.key}
                style={{
                  minHeight: 48,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  opacity: ocupada ? 0.6 : 1,
                }}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: paga, disabled: ocupada }}
                  accessibilityLabel={paga ? `Desmarcar ${conta.titulo} como paga` : `Marcar ${conta.titulo} como paga`}
                  disabled={ocupada}
                  onPress={() => void handleToggleBill(conta)}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  {paga ? (
                    <Icon name="checkmark-circle" size={24} color={colors.done} weight="fill" />
                  ) : (
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        borderWidth: 1.5,
                        borderColor: colors.hairlineStrong,
                      }}
                    />
                  )}
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={paga ? `${conta.titulo} paga. Toque para desfazer.` : `${conta.titulo}. Toque para marcar como paga.`}
                  disabled={ocupada}
                  onPress={() => void handleToggleBill(conta)}
                  style={{
                    flex: 1,
                    minHeight: 48,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                  }}
                >
                  <Text
                    variant="body"
                    numberOfLines={2}
                    color={paga ? colors.inkMuted : colors.ink}
                    style={{ flex: 1, textDecorationLine: paga ? 'line-through' : 'none' }}
                  >
                    {conta.titulo}
                  </Text>
                  <Text
                    variant="caption"
                    color={paga ? colors.inkMuted : perto ? colors.attention : colors.inkMuted}
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {formatBRL(conta.valor)}
                  </Text>
                  <Text
                    variant="caption"
                    color={paga ? colors.inkMuted : perto ? colors.attention : colors.inkMuted}
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {paga ? 'Paga' : diaCurto(conta.dueIso)}
                  </Text>
                </Pressable>
              </View>
            )
          })}
        </View>
      ) : null}

      <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
        <Text variant="caption" color={colors.inkMuted}>
          {dayIso === today ? 'Hoje' : diaCurto(dayIso)}
        </Text>
        {lista.length === 0 ? (
          <Text variant="body" color={colors.inkMuted}>
            {mode === 'concluidas' ? 'Nada concluído neste dia.' : 'Nada em aberto neste dia.'}
          </Text>
        ) : (
          lista.map((task) =>
          {
            const hora = hhmm(task.horaMinutos)
            const feita = task.status === 'done'
            const meta = metaDaTarefa(task.anotacao)
            const passos = task.checklist.length
            const passosOk = task.checklist.filter((c) => c.feito).length
            const abertos = passosDe === task.id && !lado
            const tempoOuIntervalo = hora ?? (meta.intervalDays ? `a cada ${meta.intervalDays}d` : null)
            return (
              <View key={task.id}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  minHeight: 48,
                  borderRadius: 12,
                  paddingRight: 8,
                  backgroundColor: escolhida?.id === task.id ? colors.fill : 'transparent',
                }}
              >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: feita }}
                  accessibilityLabel={feita ? 'Reabrir tarefa' : 'Concluir tarefa'}
                  onPress={() => concluirTarefa(task)}
                  style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      borderWidth: 1.5,
                      borderColor: feita ? colors.done : colors.hairlineStrong,
                      backgroundColor: feita ? colors.done : 'transparent',
                    }}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={lado ? { selected: escolhida?.id === task.id } : undefined}
                  onPress={() => (lado ? setSelId(task.id) : router.push(`/task/${task.id}`))}
                  style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
                >
                  <Text
                    variant="body"
                    numberOfLines={2}
                    color={feita ? colors.inkMuted : colors.ink}
                    style={feita ? { textDecorationLine: 'line-through' } : undefined}
                  >
                    {task.titulo}
                  </Text>
                  {meta.link ? (
                    <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
                      {meta.image ? 'Imagem' : hostCurto(meta.link)}
                    </Text>
                  ) : null}
                  {hora && meta.intervalDays ? (
                    <Text variant="caption" color={colors.inkMuted} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                      a cada {meta.intervalDays}d
                    </Text>
                  ) : null}
                </Pressable>
                {!feita && meta.durationMin ? (
                  <TimerToque taskId={task.id} minutes={meta.durationMin} />
                ) : null}
                {task.prioridade === 1 ? (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.axel,
                    }}
                  />
                ) : null}
                {passos > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Passos ${passosOk} de ${passos}`}
                    accessibilityState={{ expanded: abertos }}
                    onPress={() => (lado ? setSelId(task.id) : setPassosDe(abertos ? null : task.id))}
                    style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text
                      variant="caption"
                      color={passosOk === passos ? colors.done : colors.inkMuted}
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {passosOk}/{passos}
                    </Text>
                  </Pressable>
                ) : null}
                {tempoOuIntervalo ? (
                  <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                    {tempoOuIntervalo}
                  </Text>
                ) : null}
              </View>
              {abertos ? <PassosInline task={task} recuo={48} /> : null}
              </View>
            )
          })
        )}
        {compraConcluida ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingTop: 6,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
            }}
          >
            <Text variant="caption" color={colors.inkMuted} numberOfLines={1} style={{ flex: 1 }}>
              Compra concluída: {compraConcluida.titulo}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Registrar valor da compra"
              onPress={() =>
              {
                const seed = compraConcluida
                setCompraConcluida(null)
                useCaptureStore.getState().openCapture('expense', null, {
                  studio: true,
                  expenseSeed: { titulo: seed.titulo, categoria: seed.categoria },
                })
              }}
              hitSlop={8}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="caption" color={colors.brandInk}>
                Registrar valor
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      <NotaDoDia dayIso={dayIso} />
    </View>
  )

  if (!lado) return coluna

  return (
    // a divisória e o detalhe descem até o fim da tela, mesmo com a lista curta (topo, abas e régua ficam acima)
    <View style={{ flexDirection: 'row', gap: space.xl, alignItems: 'stretch', minHeight: Math.max(0, height - ALTURA_TOPO) }}>
      {coluna}
      <View style={{ flex: 2, minWidth: 0, borderLeftWidth: 1, borderLeftColor: colors.hairline, paddingLeft: space.xl }}>
        {escolhida ? <TarefaPainel task={escolhida} /> : null}
      </View>
    </View>
  )
}
