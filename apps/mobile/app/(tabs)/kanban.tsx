import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Icon } from '../../src/ui/Icon'
import { Modal } from '../../src/ui/Modal'
import { useLocalSearchParams } from 'expo-router'
import { syncGmailNow, type AxelDecisionEvent } from '@simply-life/shared'
import {
  Screen,
  PrimaryButton,
  SubNavTabs,
  Text,
} from '../../src/ui'
import { useTheme } from '../../src/theme/ThemeProvider'
import { useWorkspace } from '../../src/layout/useWorkspace'
import { useModules } from '../../src/hooks/useModules'
import { useDataStore } from '../../src/store/dataStore'
import { useAuthStore } from '../../src/store/authStore'
import { useGamificationStore } from '../../src/store/gamificationStore'
import { ScreenIntro } from '../../src/components/dashboard/ScreenIntro'
import { TarefasCalma } from '../../src/components/tarefas/TarefasCalma'
import { TabShell } from '../../src/components/dashboard/TabShell'
import { DueBucketColumns } from '../../src/components/kanban/DueBucketColumns'
import { KanbanGanttPane } from '../../src/components/kanban/KanbanGanttPane'
import { KanbanListPane } from '../../src/components/kanban/KanbanListPane'
import { KanbanTimelinePane } from '../../src/components/kanban/KanbanTimelinePane'
import { KanbanOrchestratorBar } from '../../src/components/kanban/KanbanOrchestratorBar'
import { KanbanDecisionLogSheet } from '../../src/components/kanban/KanbanDecisionLogSheet'
import { KanbanActivityComplex } from '../../src/components/kanban/KanbanActivityComplex'
import { KanbanFoldersPane } from '../../src/components/kanban/KanbanFoldersPane'
import { KanbanReportsPane } from '../../src/components/kanban/KanbanReportsPane'
import { KanbanOverviewPane } from '../../src/components/kanban/KanbanOverviewPane'
import { MeuMundoPane } from '../../src/components/mundo/MeuMundoPane'
import { WeeklyReviewPane } from '../../src/components/kanban/reports/WeeklyReviewPane'
import { RitmoInsights } from '../../src/components/kanban/reports/RitmoInsights'
import { WaitingReportPane } from '../../src/components/kanban/reports/WaitingReportPane'
import { authedApi } from '../../src/lib/integrationsApi'
import { fetchDecisionEvents } from '../../src/lib/sync/decisionLog'
import { useBoardReplanStore } from '../../src/store/boardReplanStore'
import { useWebDesk } from '../../src/components/dashboard/web/webBox'
import { WebKanbanHeader } from '../../src/components/kanban/web/WebKanbanHeader'
import { WebKanbanTabs } from '../../src/components/kanban/web/WebKanbanTabs'
import { WebBoardActions } from '../../src/components/kanban/web/WebBoardActions'
import { useSectionState, usePublishSectionTabs } from '../../src/store/sectionNavStore'
import { friendlyError } from '../../src/lib/friendlyError'

type Hub = 'mundo' | 'board' | 'lista' | 'feitas' | 'pastas' | 'gantt' | 'relatorios' | 'filtros'
type ReportMode = 'semana' | 'esperas' | 'desempenho' | 'overview' | 'timeline' | 'ritmo'

const REPORT_TABS: { id: ReportMode; label: string }[] = [
  { id: 'semana', label: 'Semana' },
  { id: 'esperas', label: 'Esperas' },
  { id: 'desempenho', label: 'Desempenho' },
  { id: 'overview', label: 'Visão geral' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'ritmo', label: 'Ritmo' },
]

export default function KanbanScreen()
{
  const { relatorio, hub: hubParam, dia: diaParam } = useLocalSearchParams<{ relatorio?: string; hub?: string; dia?: string }>()
  const { space, colors } = useTheme()
  const { layout } = useWorkspace()
  // computador: cabeçalho e barra de abas de site; celular segue igual
  const desk = useWebDesk()
  const modules = useModules()
  const [hub, setHub] = useSectionState<Hub>('kanban', () =>
    relatorio === 'esperas' ? 'relatorios' : modules.on('tasks') ? 'lista' : 'mundo')
  const [report, setReport] = useState<ReportMode>(relatorio === 'esperas' ? 'esperas' : 'semana')
  const [logOpen, setLogOpen] = useState(false)
  const [syncMsg, setSyncMsg] = useState('')
  const tasks = useDataStore((s) => s.tasks) ?? []
  const loading = useDataStore((s) => s.loading)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const isGuest = useAuthStore((s) => s.isGuest)
  const history = useGamificationStore((s) => s.history)
  const logEvent = useGamificationStore((s) => s.logEvent)
  const openCount = useMemo(
    () => tasks.filter((t) => t.status !== 'done').length,
    [tasks],
  )
  const doneCount = useMemo(
    () => tasks.filter((t) => t.status === 'done').length,
    [tasks],
  )

  const lastBatch = useBoardReplanStore((s) => s.lastBatch)
  const [remoteEvents, setRemoteEvents] = useState<AxelDecisionEvent[]>([])

  useEffect(() =>
  {
    if (!logOpen || isGuest) return
    const since = new Date(Date.now() - 30 * 86400000).toISOString()
    void fetchDecisionEvents(since).then(setRemoteEvents)
  }, [logOpen, isGuest, lastBatch])

  // Convidado/offline: o último lote de mudanças vem da memória local
  const localBatchEvents: AxelDecisionEvent[] = lastBatch
    ? lastBatch.moves.map((m) => ({
        id: `${lastBatch.id}-${m.taskId}`,
        user_id: 'local',
        task_id: null,
        kind: m.kind,
        rationale: m.reason,
        score: null,
        horizon: m.to,
        created_at: lastBatch.at,
        batch_id: lastBatch.id,
        from_date: m.from,
        to_date: m.to,
        undone_at: lastBatch.undone.includes(m.taskId) ? lastBatch.at : null,
      }))
    : []

  const localEvents: AxelDecisionEvent[] = history
    .filter((h) => h.kind === 'decision')
    .map((h) => ({
      id: h.id,
      user_id: 'local',
      task_id: null,
      kind: 'manual_override',
      rationale: h.detail ?? h.title,
      score: null,
      horizon: null,
      created_at: h.at,
    }))

  const events: AxelDecisionEvent[] = remoteEvents.length
    ? [...remoteEvents, ...localEvents]
    : [...localBatchEvents, ...localEvents]

  // Dia, Kanban e Meu Mundo no primeiro nível; o resto em Mais
  const [maisAberto, setMaisAberto] = useState(false)
  const hubTabs = ([
    { id: 'lista', label: 'Dia' },
    { id: 'board', label: 'Kanban', count: openCount },
    { id: 'mundo', label: 'Meu Mundo' },
    { id: 'feitas', label: 'Concluídas', count: doneCount },
    { id: 'gantt', label: 'Gantt' },
    { id: 'pastas', label: 'Pastas' },
    { id: 'filtros', label: 'Filtros' },
    { id: 'relatorios', label: 'Relatórios' },
  ] as { id: Hub; label: string; count?: number }[]).filter((t) =>
    t.id === 'mundo' ? modules.on('routine') || modules.on('tasks') : modules.on('tasks'))
  // computador: as abas principais ficam na barra lateral, como subitens de Tarefas
  usePublishSectionTabs('kanban', hubTabs)
  const primeiros = hubTabs.filter((t) => t.id === 'lista' || t.id === 'board' || t.id === 'mundo').map(({ id, label }) => ({ id, label }))
  const hubShown = hubTabs.some((t) => t.id === hub) ? hub : (hubTabs[0]?.id ?? hub)
  useEffect(() =>
  {
    // sempre publica: o + central sabe quando o Meu Mundo está aberto
    setHub(hubShown)
  }, [hubShown, setHub])
  // aviso do Meu Mundo abre direto na aba
  useEffect(() =>
  {
    if (hubParam === 'mundo') setHub('mundo')
  }, [hubParam])

  return (
    <Screen
      wide
      scroll
      refreshing={loading}
      onRefresh={() => void refreshAll({ isGuest })}
      header={desk ? undefined : (
        <View style={{ gap: space.md, paddingTop: space.md, paddingBottom: space.sm, backgroundColor: colors.canvas }}>
          <ScreenIntro
            title="Tarefas"
            right={(
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mais vistas"
                onPress={() => setMaisAberto(true)}
                style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
              >
                <Icon name="ellipsis-horizontal" size={20} color={colors.inkMuted} />
              </Pressable>
            )}
          />
          {primeiros.length > 1 ? (
            <SubNavTabs
              variant="line"
              accent="axel"
              tabs={primeiros}
              value={hubShown === 'feitas' ? 'lista' : (primeiros.some((t) => t.id === hubShown) ? hubShown : primeiros[0]!.id)}
              onChange={setHub}
            />
          ) : null}
        </View>
      )}
    >
      <TabShell fullWidth={hub === 'board' || hub === 'mundo' || hub === 'gantt'}>
        {desk ? (
          <>
            <WebKanbanHeader
              actions={hub === 'board' || hub === 'lista' || hub === 'pastas' ? <WebBoardActions /> : null}
            />
            <WebKanbanTabs tabs={hubTabs} value={hubShown} onChange={setHub} />
          </>
        ) : null}

        {hub === 'relatorios' ? (
          <View style={{ gap: space.xs }}>
            {/* sub-abas no mesmo sublinhado do resto do app, sem pílula escura */}
            {desk ? (
              <WebKanbanTabs
                size="sm"
                tabs={REPORT_TABS}
                value={report}
                onChange={setReport}
                right={
                  <PrimaryButton
                    label="Histórico de alterações"
                    icon="reload-outline"
                    variant="link"
                    size="sm"
                    onPress={() => setLogOpen(true)}
                  />
                }
              />
            ) : (
              <SubNavTabs variant="line" accent="axel" tabs={REPORT_TABS} value={report} onChange={setReport} />
            )}
            {/* ações secundárias como links, numa linha só; Gmail só aparece com conta */}
            <View style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap', alignItems: 'center' }}>
              {desk ? null : (
                <PrimaryButton
                  label="Histórico de alterações"
                  icon="reload-outline"
                  variant="link"
                  size="sm"
                  onPress={() => setLogOpen(true)}
                />
              )}
              {!isGuest ? (
              <PrimaryButton
                label="Sincronizar Gmail"
                icon="mail-outline"
                variant="link"
                size="sm"
                onPress={() =>
                {
                  void (async () =>
                  {
                    try
                    {
                      const api = await authedApi()
                      const r = await syncGmailNow(api)
                      setSyncMsg(`${r.tarefas_geradas} tarefa(s) de ${r.emails_lidos} e-mail(s)`)
                      logEvent(
                        'system',
                        'Sync Gmail',
                        `${r.tarefas_geradas} tarefas de ${r.emails_lidos} emails`,
                      )
                      await refreshAll({ isGuest })
                    }
                    catch (e)
                    {
                      setSyncMsg(friendlyError(e, 'Sync indisponível'))
                    }
                  })()
                }}
              />
              ) : null}
            </View>
            {syncMsg ? (
              <PrimaryButton label={syncMsg} variant="link" onPress={() => setSyncMsg('')} />
            ) : null}
          </View>
        ) : null}

        <View style={{ marginTop: desk ? 4 : space.sm }}>
          {hub === 'lista' || hub === 'feitas' ? (
            <TarefasCalma
              tasks={tasks}
              mode={hub === 'feitas' ? 'concluidas' : 'abertas'}
              onMode={(modo) => setHub(modo === 'concluidas' ? 'feitas' : 'lista')}
            />
          ) : null}
          {hub === 'filtros' ? (
            <KanbanListPane tasks={tasks} onSeeDone={() => setHub('feitas')} />
          ) : null}
          {hub === 'mundo' ? <MeuMundoPane initialDia={typeof diaParam === 'string' ? diaParam : undefined} /> : null}
          {hub === 'pastas' ? <KanbanFoldersPane tasks={tasks} /> : null}
          {hub === 'board' ? <DueBucketColumns tasks={tasks} /> : null}
          {hub === 'gantt' ? <KanbanGanttPane tasks={tasks} /> : null}
          {hub === 'relatorios' && report === 'desempenho' ? <KanbanReportsPane tasks={tasks} /> : null}
          {hub === 'relatorios' && report === 'overview' ? <KanbanOverviewPane tasks={tasks} /> : null}
          {hub === 'relatorios' && report === 'timeline' ? <KanbanTimelinePane tasks={tasks} /> : null}
          {hub === 'relatorios' && report === 'semana' ? <WeeklyReviewPane tasks={tasks} /> : null}
          {hub === 'relatorios' && report === 'esperas' ? <WaitingReportPane tasks={tasks} /> : null}
          {hub === 'relatorios' && report === 'ritmo' ? (
            <View style={{ gap: space.md }}>
              <KanbanActivityComplex tasks={tasks} />
              <RitmoInsights tasks={tasks} />
            </View>
          ) : null}
        </View>
      </TabShell>
      <Modal visible={maisAberto} transparent animationType="fade" onRequestClose={() => setMaisAberto(false)}>
        <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
          <Pressable
            accessibilityLabel="Fechar"
            onPress={() => setMaisAberto(false)}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
          />
          <ScrollView
            style={{
              backgroundColor: colors.canvas,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
              width: '100%',
              maxWidth: layout.folhaLargura,
              alignSelf: 'center',
              maxHeight: layout.tabletRetrato ? '60%' : '70%',
            }}
            contentContainerStyle={{ padding: space.lg, gap: 0 }}
          >
            <Text variant="caption" color={colors.inkMuted} style={{ paddingBottom: 4 }}>
              Vistas
            </Text>
            {hubTabs
              .filter((t) => !['lista', 'feitas', 'board', 'mundo'].includes(t.id))
              .map((t, idx) => (
                <Pressable
                  key={t.id}
                  accessibilityRole="button"
                  onPress={() =>
                  {
                    setMaisAberto(false)
                    setHub(t.id)
                  }}
                  style={({ pressed }) => ({
                    minHeight: 48,
                    justifyContent: 'center',
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                    opacity: pressed ? 0.65 : 1,
                  })}
                >
                  <Text variant="body">{t.label}</Text>
                </Pressable>
              ))}
            <KanbanOrchestratorBar tasks={tasks} onDone={() => setMaisAberto(false)} />
          </ScrollView>
        </View>
      </Modal>
      <KanbanDecisionLogSheet
        visible={logOpen}
        events={events}
        onClose={() => setLogOpen(false)}
      />
    </Screen>
  )
}
