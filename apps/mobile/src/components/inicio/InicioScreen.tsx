import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  addDaysIso,
  detectPurchaseTask,
  estadoDoDia,
  evaluateDayCapacity,
  falaDoAxel,
  fixedMeds,
  humorDoDia,
  isCycleSensitiveOn,
  isoDaysAgo,
  localTodayIso,
  medDayState,
  metaDaTarefa,
  pickTasksToDeferOnLowCapacity,
  strongSignalsCount,
  tarefaNoDia,
  type FinanceCategory,
  type MobileTask,
} from '@simply-life/shared'
import { Card, ListRow, Screen, Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { Modal } from '../../ui/Modal'
import { TabShell } from '../dashboard/TabShell'
import { MoreMenuExit } from '../dashboard/MoreMenuExit'
import { HomeWeatherChip } from '../dashboard/HomeWeatherChip'
import { CircleCornerButton } from '../social/CircleCornerButton'
import { MoodFaceRow } from '../MoodFace'
import { LadoDoDia } from './LadoDoDia'
import { HojeDinheiroSaude } from './HojeDinheiroSaude'
import { PassosInline } from '../tarefas/PassosInline'
import { AguaRapida, AxelLinha, EloResumo, PlanoDaNoite } from './InicioExtras'
import { AdiarSheet } from './AdiarSheet'
import { useWorkspace } from '../../layout/useWorkspace'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useBodyWeekStore } from '../../store/bodyWeekStore'
import { useCaptureStore } from '../../store/captureStore'
import { useDataStore } from '../../store/dataStore'
import { useGlobalSearchStore } from '../../store/globalSearchStore'
import { mergeMedicamentosExtras, useHealthExtrasStore } from '../../store/healthExtrasStore'
import { useMeuMundoStore } from '../../store/meuMundoStore'
import { usePlanLogStore } from '../../store/planLogStore'
import { usePrefsStore } from '../../store/prefsStore'
import { resolveAxelName } from '../../lib/axelName'
import { syncMorningCheckInReminder } from '../../lib/pushNotifications'
import { openFocusForTask } from '../../lib/openFocus'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const MENU: { label: string; subtitle: string; href: string }[] = [
  { label: 'Buscar em tudo', subtitle: 'Tarefas, gastos, notas e humor', href: '__search__' },
  { label: 'Seu ano', subtitle: 'Retrospectiva de dinheiro, tarefas e saúde', href: '/retrospectiva' },
  { label: 'Rotina passo a passo', subtitle: 'Fazer um passo de cada vez com timer', href: '/rotina-play' },
  { label: 'Apoio do dia', subtitle: 'Energia, lugares e espera de gasto', href: '/apoio' },
  { label: 'Juntos', subtitle: 'Amigos, metas e esperas', href: '/juntos' },
  { label: 'Perfil', subtitle: 'Conta e foto', href: '/perfil' },
  { label: 'Configurações', subtitle: 'Integrações e sistema', href: '/configuracoes' },
  { label: 'Seu AXEL', subtitle: 'Formas e preferências', href: '/seu-axel' },
  { label: 'Mais do dia', subtitle: 'Plano, mapas e resumos', href: '/mais-do-dia' },
  { label: 'Histórico AXEL', subtitle: 'Briefings e decisões', href: '/axel/historico' },
  { label: 'Personalizar Início', subtitle: 'Atalhos da Home', href: '/personalizar-inicio' },
  { label: 'Preferências', subtitle: 'Módulos, metas e alertas', href: '/preferencias' },
  { label: 'Relatórios', subtitle: 'Resumos semanais', href: '/relatorios' },
  { label: 'Meu Mundo', subtitle: 'Semana e dia', href: '/calendario' },
  { label: 'Sua semana', subtitle: 'Como foi e o que vem', href: '/semana' },
  { label: 'Anotações', subtitle: 'Notas', href: '/anotacoes' },
  { label: 'Elo', subtitle: 'Dias seguidos', href: '/ofensiva' },
  { label: 'Relatório', subtitle: 'Um período, em PDF', href: '/relatorio' },
  { label: 'Modo foco', subtitle: 'Timer', href: '/foco' },
  { label: 'Hábitos', subtitle: 'Marque o dia', href: '/habitos' },
  { label: 'Metas importantes', subtitle: 'O que dura o ano', href: '/metas-vida' },
  { label: 'Saúde', subtitle: 'Humor, água, remédios e acalmar', href: '/(tabs)/saude' },
  { label: 'Carteira', subtitle: 'Gastos, contas e cartões', href: '/(tabs)/financeiro' },
]

function parseMedMin(horario: string): number | null
{
  const m = horario.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h < 0 || h > 23 || min < 0 || min > 59) return null
  return h * 60 + min
}

function saudacao(hora: number): string
{
  if (hora < 12) return 'Bom dia'
  if (hora < 18) return 'Boa tarde'
  return 'Boa noite'
}

function diaCurto(iso: string): string
{
  const dia = Number(iso.slice(8, 10))
  const mes = Number(iso.slice(5, 7)) - 1
  return `${dia} ${MESES[mes] ?? ''}`
}

function hora(min: number | null): string | null
{
  if (min == null) return null
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

function Caixa({
  feito,
  onPress,
  label,
}: {
  feito?: boolean
  onPress: () => void
  label: string
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: Boolean(feito) }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 1.5,
          borderColor: feito ? colors.done : colors.hairlineStrong,
          backgroundColor: feito ? colors.done : 'transparent',
        }}
      />
    </Pressable>
  )
}

export function InicioScreen()
{
  const { colors, space, mode, setMode } = useTheme()
  const router = useRouter()
  const email = useAuthStore((s) => s.sessionEmail)
  const isGuest = useAuthStore((s) => s.isGuest)
  const signOut = useAuthStore((s) => s.signOut)
  const tasks = useDataStore((s) => s.tasks) ?? []
  const humor = useDataStore((s) => s.humor) ?? []
  const medicamentos = useDataStore((s) => s.medicamentos) ?? []
  const loading = useDataStore((s) => s.loading)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const toggleTaskDone = useDataStore((s) => s.toggleTaskDone)
  const patchTask = useDataStore((s) => s.patchTask)
  const addTask = useDataStore((s) => s.addTask)
  const addHumor = useDataStore((s) => s.addHumor)
  const sleepHours = useBodyWeekStore((s) => s.sleepHours)
  const hydrateBodyWeek = useBodyWeekStore((s) => s.hydrate)
  const medMeta = useHealthExtrasStore((s) => s.medMeta)
  const medLogsByDay = useHealthExtrasStore((s) => s.medLogsByDay)
  const signalsByDay = useHealthExtrasStore((s) => s.signalsByDay)
  const cycleEnabled = useHealthExtrasStore((s) => s.cycleEnabled)
  const cycleEntries = useHealthExtrasStore((s) => s.cycleEntries)
  const hydrateHealthExtras = useHealthExtrasStore((s) => s.hydrate)
  const phoneEvents = useMeuMundoStore((s) => s.phoneEvents) ?? []
  const prefs = usePrefsStore((s) => s.prefs)
  const hydratePrefs = usePrefsStore((s) => s.hydrate)
  const { layout, showRail } = useWorkspace()
  // Duas colunas só em paisagem larga; no tablet em pé fica 1 coluna confortável com semana e nota abaixo do Elo
  const duas = layout.colunasInicio === 2
  const resumoAbaixo = !duas && layout.classe !== 'compact'
  const [passosDe, setPassosDe] = useState<string | null>(null)
  const [adiando, setAdiando] = useState<MobileTask | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [checkError, setCheckError] = useState<string | null>(null)
  const [humorEscolhido, setHumorEscolhido] = useState<number | null>(null)
  const [salvandoHumor, setSalvandoHumor] = useState(false)
  const [notaHumor, setNotaHumor] = useState('')
  const [excluida, setExcluida] = useState<MobileTask | null>(null)
  const [compraConcluida, setCompraConcluida] = useState<{ titulo: string; categoria: FinanceCategory } | null>(null)
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const compraTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const humorDispensado = usePlanLogStore((s) => s.humorInicioDismissed)
  const dispensarHumor = usePlanLogStore((s) => s.dismissHumorInicio)
  const hidratarPlano = usePlanLogStore((s) => s.hydrate)
  const planos = usePlanLogStore((s) => s.plans)

  useEffect(() =>
  {
    void hydratePrefs()
    void hydrateBodyWeek()
    void hydrateHealthExtras()
  }, [hydratePrefs, hydrateBodyWeek, hydrateHealthExtras])

  useEffect(() =>
  {
    return () =>
    {
      if (undoTimer.current) clearTimeout(undoTimer.current)
      if (compraTimer.current) clearTimeout(compraTimer.current)
    }
  }, [])

  const desfazerExclusao = () =>
  {
    if (!excluida) return
    if (undoTimer.current) clearTimeout(undoTimer.current)
    const t = excluida
    setExcluida(null)
    void addTask(t.titulo, isGuest, t.anotacao || undefined, {
      dataVencimento: t.dataVencimento,
      horaMinutos: t.horaMinutos,
      estimativaMinutos: t.estimativaMinutos,
      prioridade: t.prioridade,
    })
  }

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

  const hoje = localTodayIso()
  const agora = new Date()
  const nome = resolveAxelName({
    isGuest,
    callsYou: prefs.axel_calls_you,
    displayName: prefs.display_name,
    email,
  })
  const letra = (nome || email || 'P').trim().charAt(0).toUpperCase() || 'P'
  const dataTopo = `${agora.getDate()} ${MESES[agora.getMonth()]}`

  const atrasadas = useMemo(
    () =>
      tasks.filter((t) =>
      {
        const due = t.dataVencimento?.slice(0, 10)
        if (t.status === 'done' || !due || due >= hoje) return false
        return !tarefaNoDia(t, hoje, hoje)
      }),
    [tasks, hoje],
  )
  const noHoje = useMemo(
    () => tasks.filter((t) => tarefaNoDia(t, hoje, hoje)),
    [tasks, hoje],
  )
  const futurasCount = useMemo(
    () => tasks.filter((t) => t.status !== 'done' && t.dataVencimento && t.dataVencimento.slice(0, 10) > hoje).length,
    [tasks, hoje],
  )
  const prioridadeId = planos.find((p) => p.date === hoje)?.priorityId ?? null
  const prioridadeHoje = prioridadeId ? noHoje.find((t) => t.id === prioridadeId) ?? null : null
  const feitas = noHoje.filter((t) => t.status === 'done').length
  const total = noHoje.length
  const concluido = estadoDoDia(feitas, total) === 'concluido'
  const opacidadeHoje = concluido ? 0.58 : 1
  const proximas = noHoje.filter((t) => t.status !== 'done').slice(0, 3)
  const humorHoje = humorDoDia(humor)?.humor
  const agoraMin = agora.getHours() * 60 + agora.getMinutes()
  const proximaHora = noHoje
    .filter((t) => t.status !== 'done' && t.horaMinutos != null && t.horaMinutos >= agoraMin)
    .sort((a, b) => (a.horaMinutos ?? 0) - (b.horaMinutos ?? 0))[0]

  const cap = useMemo(() =>
  {
    const minutosAgendaExterna = phoneEvents
      .filter((e) => e.date === hoje && e.busy && !e.allDay && e.inicio != null && e.fim != null)
      .reduce((acc, e) => acc + Math.max(0, (e.fim ?? 0) - (e.inicio ?? 0)), 0)
    return evaluateDayCapacity({
      sonoHoras: sleepHours[hoje] ?? null,
      humor: humorHoje ?? null,
      sinaisFortes: strongSignalsCount(signalsByDay[hoje]),
      janelaSensivelCiclo: cycleEnabled && isCycleSensitiveOn(cycleEntries, hoje),
      minutosAgendaExterna,
    })
  }, [phoneEvents, hoje, sleepHours, humorHoje, signalsByDay, cycleEnabled, cycleEntries])

  const deferPlan = useMemo(
    () => (cap.nivel === 'reduzida' ? pickTasksToDeferOnLowCapacity(noHoje, cap.limiteEssenciais) : { keep: noHoje, defer: [] }),
    [cap.nivel, cap.limiteEssenciais, noHoje],
  )

  const deixarSoEssencial = () =>
  {
    const amanha = addDaysIso(hoje, 1)
    for (const t of deferPlan.defer)
    {
      void patchTask(t.id, { dataVencimento: amanha }, isGuest)
    }
  }

  const remedioPendente = useMemo(() =>
  {
    const merged = mergeMedicamentosExtras(medicamentos, medMeta)
    const logs = medLogsByDay[hoje] ?? []
    const pendente = fixedMeds(merged).find((m) =>
    {
      const st = medDayState(m, logs, hoje).status
      if (st !== 'pendente') return false
      const min = parseMedMin(m.horario)
      return min == null || min <= agoraMin + 30
    })
    return pendente ? `${pendente.nome} às ${pendente.horario}` : null
  }, [medicamentos, medMeta, medLogsByDay, hoje, agoraMin])

  const fala = falaDoAxel({
    atrasadas: atrasadas.length,
    feitas,
    total,
    humor: humorHoje ?? null,
    proxima: proximaHora ? { titulo: proximaHora.titulo, horaMinutos: proximaHora.horaMinutos } : null,
    capacidade: cap.nivel,
    resumoCapacidade: cap.resumoCurto,
    remedioPendente,
  })
  // a frase do remédio leva para onde se marca a dose
  const falaDoRemedio = Boolean(remedioPendente) && fala.includes(remedioPendente as string)

  useEffect(() =>
  {
    void syncMorningCheckInReminder({ sleep: false, mood: humorHoje == null })
  }, [humorHoje])

  useEffect(() =>
  {
    void hidratarPlano()
  }, [hidratarPlano])

  const abrir = (task: MobileTask) => router.push(`/task/${task.id}`)

  return (
    <Screen
      wide
      scroll
      refreshing={loading}
      onRefresh={() => void refreshAll({ isGuest })}
    >
      <TabShell>
        <View style={{ gap: space.lg, maxWidth: layout.larguraConteudo, width: '100%', alignSelf: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, gap: 4 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <Text variant="body" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {dataTopo}
              </Text>
              <Text variant="body" color={colors.inkFaint}>·</Text>
              <HomeWeatherChip naLinha />
            </View>
            {/* celular: o Diário não cabe na barra de baixo, então mora aqui */}
            {showRail ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Diário"
                onPress={() => router.push('/(tabs)/diario' as never)}
                style={({ pressed }) => ({
                  width: 44,
                  height: 44,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Icon name="book-outline" size={22} color={colors.ink} />
              </Pressable>
            )}
            <CircleCornerButton size={40} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={showRail ? 'Atalhos' : 'Conta e atalhos'}
              onPress={() => setMenuOpen(true)}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: showRail ? 'transparent' : colors.brand,
              }}
            >
              {/* com a barra (lateral ou do topo) o perfil já está nela: aqui ficam só os atalhos */}
              {showRail ? (
                <Icon name="ellipsis-horizontal" size={22} color={colors.ink} />
              ) : (
                <Text variant="label" color={colors.onBrand}>
                  {letra}
                </Text>
              )}
            </Pressable>
          </View>

          <Text variant="section" style={{ fontSize: 28, lineHeight: 34 }}>
            {nome ? `${saudacao(agora.getHours())}, ${nome}` : saudacao(agora.getHours())}
          </Text>
          <AxelLinha fala={fala} href={falaDoRemedio ? '/(tabs)/saude?care=medicamentos' : undefined} />

          <View style={duas ? { flexDirection: 'row', gap: space.xl, alignItems: 'stretch' } : { gap: space.lg }}>
          <View style={{ flex: duas ? 3 : undefined, minWidth: 0, gap: space.lg }}>
          <PlanoDaNoite tasks={tasks} hoje={hoje} />
          {atrasadas.length > 0 ? (
            <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <Text variant="caption" color={colors.axel}>
                Atrasado
              </Text>
              {atrasadas.slice(0, 3).map((task) =>
              {
                const due = task.dataVencimento?.slice(0, 10) ?? hoje
                return (
                  <View key={task.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Caixa
                      label={`Concluir ${task.titulo}`}
                      onPress={() => concluirTarefa(task)}
                    />
                    <Pressable
                      onPress={() => abrir(task)}
                      style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
                    >
                      <Text variant="body" numberOfLines={2}>
                        {task.titulo}
                      </Text>
                      <Text variant="caption" color={colors.axel}>
                        {due === isoDaysAgo(1) ? 'Ontem' : diaCurto(due)}
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Adiar ${task.titulo}`}
                      onPress={() => setAdiando(task)}
                      hitSlop={6}
                      style={({ pressed }) => ({
                        width: 40,
                        height: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed ? 0.5 : 0.8,
                      })}
                    >
                      <Icon name="arrow-redo-outline" size={18} color={colors.inkMuted} />
                    </Pressable>
                  </View>
                )
              })}
            </View>
          ) : null}

          {/* sem tarefa no dia o bloco some: "0/0" e "Nada para hoje" não dizem nada (a fala do AXEL já avisa) */}
          {total > 0 || compraConcluida || excluida ? (
          <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', opacity: opacidadeHoje }}>
              <Text variant="caption" color={colors.inkMuted}>
                Hoje
              </Text>
              <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
                {feitas}/{total}
              </Text>
            </View>
            <View
              style={{
                height: 4,
                borderRadius: 999,
                backgroundColor: colors.fill,
                overflow: 'hidden',
                opacity: opacidadeHoje,
              }}
            >
              <View
                style={{
                  height: 4,
                  width: total === 0 ? '0%' : `${Math.round((feitas / total) * 100)}%`,
                  backgroundColor: colors.brand,
                }}
              />
            </View>
            {prioridadeHoje ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Prioridade de hoje: ${prioridadeHoje.titulo}`}
                onPress={() => abrir(prioridadeHoje)}
                style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 44, paddingTop: 10 }}
              >
                <Text variant="caption" color={colors.inkMuted}>Prioridade</Text>
                <Text
                  variant="bodyStrong"
                  color={prioridadeHoje.status === 'done' ? colors.inkMuted : colors.ink}
                  style={{ flex: 1 }}
                  numberOfLines={1}
                >
                  {prioridadeHoje.titulo}
                </Text>
              </Pressable>
            ) : null}
            {cap.nivel === 'reduzida' && deferPlan.defer.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Deixar só o essencial: adiar ${deferPlan.defer.length} tarefa(s) para amanhã`}
                onPress={deixarSoEssencial}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  minHeight: 44,
                  paddingVertical: 6,
                  borderTopWidth: 1,
                  borderTopColor: colors.hairline,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <Text variant="caption" color={colors.inkMuted} style={{ flex: 1 }}>
                  Deixar só o essencial
                </Text>
                <Text variant="caption" color={colors.brandInk} style={{ fontVariant: ['tabular-nums'] }}>
                  Adiar {deferPlan.defer.length}
                </Text>
              </Pressable>
            ) : null}
            {proximas.length === 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 36 }}>
                <Text variant="body" color={colors.inkMuted} style={{ opacity: opacidadeHoje }}>
                  {concluido ? 'Tudo concluído' : 'Nada para hoje.'}
                </Text>
                {futurasCount > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.push('/(tabs)/kanban')}
                    style={{ minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text variant="caption" color={colors.brandInk} style={{ fontVariant: ['tabular-nums'] }}>
                      {futurasCount === 1 ? '1 próxima' : `${futurasCount} próximas`}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              proximas.map((task) =>
              {
                const meta = metaDaTarefa(task.anotacao)
                const quando = hora(task.horaMinutos)
                  ?? (meta.durationMin ? `${meta.durationMin} min` : meta.intervalDays ? `a cada ${meta.intervalDays}d` : null)
                const passos = task.checklist.length
                const passosOk = task.checklist.filter((c) => c.feito).length
                const abertos = passosDe === task.id
                return (
                <View key={task.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Caixa
                    label={`Concluir ${task.titulo}`}
                    onPress={() => concluirTarefa(task)}
                  />
                  <Pressable
                    onPress={() => abrir(task)}
                    style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
                  >
                    <Text variant="body" numberOfLines={2}>
                      {task.titulo}
                    </Text>
                  </Pressable>
                  {passos > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Passos ${passosOk} de ${passos}`}
                      accessibilityState={{ expanded: abertos }}
                      onPress={() => setPassosDe(abertos ? null : task.id)}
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
                  {quando ? (
                    <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                      {quando}
                    </Text>
                  ) : null}
                  {meta.durationMin ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Focar em ${task.titulo}`}
                      onPress={() => openFocusForTask(router, task.id)}
                      hitSlop={6}
                      style={({ pressed }) => ({
                        width: 40,
                        height: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        opacity: pressed ? 0.5 : 0.8,
                      })}
                    >
                      <Icon name="play" weight="regular" size={18} color={colors.inkMuted} />
                    </Pressable>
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
            {excluida ? (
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
                  "{excluida.titulo}" excluída
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Desfazer exclusão"
                  onPress={desfazerExclusao}
                  hitSlop={8}
                  style={{ minHeight: 36, justifyContent: 'center' }}
                >
                  <Text variant="caption" color={colors.brandInk}>
                    Desfazer
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
          ) : null}

          {humorHoje == null && humorDispensado !== hoje ? (
            <View style={{ gap: 10, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text variant="caption" color={colors.inkMuted} style={{ flex: 1 }}>
                  Humor
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={humorEscolhido != null ? 'Cancelar' : 'Agora não'}
                  onPress={() =>
                  {
                    if (humorEscolhido != null)
                    {
                      setHumorEscolhido(null)
                      setNotaHumor('')
                      setCheckError(null)
                    }
                    else
                    {
                      dispensarHumor(hoje)
                    }
                  }}
                  style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
                >
                  <Text variant="label" color={colors.inkMuted}>
                    {humorEscolhido != null ? 'Cancelar' : 'Agora não'}
                  </Text>
                </Pressable>
              </View>
              <MoodFaceRow
                value={humorEscolhido}
                onChange={(n) =>
                {
                  setCheckError(null)
                  setHumorEscolhido(n)
                }}
              />
              {humorEscolhido != null ? (
                <View style={{ gap: 8 }}>
                  <TextInput
                    value={notaHumor}
                    onChangeText={setNotaHumor}
                    placeholder="Quer anotar algo? (opcional)"
                    placeholderTextColor={colors.inkFaint}
                    multiline
                    style={{
                      minHeight: 44,
                      paddingVertical: 10,
                      borderBottomWidth: 1,
                      borderBottomColor: colors.hairlineStrong,
                      color: colors.ink,
                      fontSize: 15,
                    }}
                  />
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 16 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Salvar humor"
                      disabled={salvandoHumor}
                      onPress={() =>
                      {
                        if (salvandoHumor) return
                        setSalvandoHumor(true)
                        setCheckError(null)
                        void addHumor(humorEscolhido, notaHumor.trim() || undefined, isGuest)
                          .then(() =>
                          {
                            setHumorEscolhido(null)
                            setNotaHumor('')
                          })
                          .catch(() =>
                          {
                            setCheckError('Não foi possível registrar.')
                          })
                          .finally(() => setSalvandoHumor(false))
                      }}
                      style={({ pressed }) => ({
                        minHeight: 44,
                        justifyContent: 'center',
                        opacity: salvandoHumor ? 0.5 : pressed ? 0.7 : 1,
                      })}
                    >
                      <Text variant="label" color={colors.brandInk}>
                        {salvandoHumor ? 'Salvando...' : 'Salvar'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
              {checkError ? (
                <Text variant="caption" color={colors.danger}>
                  {checkError}
                </Text>
              ) : null}
            </View>
          ) : null}
          <HojeDinheiroSaude hoje={hoje} />
          <AguaRapida />
          <EloResumo />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Seu ano ${hoje.slice(0, 4)}`}
            onPress={() => router.push('/retrospectiva' as never)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              minHeight: 48,
              paddingVertical: 10,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
              Seu ano · {hoje.slice(0, 4)}
            </Text>
            <Text variant="label" color={colors.brandInk}>
              Ver resumo
            </Text>
          </Pressable>
          {resumoAbaixo ? <LadoDoDia tasks={tasks} humores={humor.map((h) => h.humor)} hoje={hoje} compacto /> : null}
          </View>
          {duas ? <LadoDoDia tasks={tasks} humores={humor.map((h) => h.humor)} hoje={hoje} /> : null}
          </View>
        </View>
      </TabShell>

      <AdiarSheet task={adiando} onClose={() => setAdiando(null)} />

      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
          <Pressable
            accessibilityLabel="Fechar menu"
            onPress={() => setMenuOpen(false)}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
          />
          <ScrollView
            style={{
              backgroundColor: colors.elevated,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              maxWidth: layout.folhaLargura,
              maxHeight: '80%',
              alignSelf: 'center',
              width: '100%',
            }}
            contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl, gap: space.md }}
          >
            <Text variant="section">{showRail ? 'Atalhos' : 'Conta'}</Text>
            <Card tone="elevated" style={{ paddingVertical: space.xs, borderRadius: 16 }}>
              <ListRow
                title={mode === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
                onPress={() => setMode(mode === 'dark' ? 'light' : 'dark')}
              />
            </Card>
            <Card tone="elevated" style={{ paddingVertical: space.xs, borderRadius: 16 }}>
              {MENU.filter((item) => !showRail || item.href !== '/perfil').map((item) => (
                <ListRow
                  key={item.href}
                  title={item.label}
                  subtitle={item.subtitle}
                  right="›"
                  showSeparator
                  onPress={() =>
                  {
                    setMenuOpen(false)
                    if (item.href === '__search__')
                    {
                      useGlobalSearchStore.getState().openSearch()
                      return
                    }
                    router.push(item.href as never)
                  }}
                />
              ))}
            </Card>
            <MoreMenuExit
              onClose={() => setMenuOpen(false)}
              onSignOut={() =>
              {
                setMenuOpen(false)
                void signOut()
                router.replace('/login')
              }}
            />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  )
}
