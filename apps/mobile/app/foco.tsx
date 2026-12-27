import { useEffect, useMemo, useRef, useState } from 'react'
import { View, Pressable, ScrollView } from 'react-native'
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router'
import { Icon } from '../src/ui/Icon'
import { SafeAreaView } from 'react-native-safe-area-context'
import {
  avancarPasso,
  buildVisualDay,
  learnedFactorFor,
  MAIS_MINUTOS_FOCO,
  passoAtual,
  textoDoPasso,
  formatMinutesPt,
  localTodayIso,
  nowAndNext,
  priorityTodayTasks,
  timerMilestonesCrossed,
  TIMER_MILESTONE_COPY,
  XP_FOCUS_SESSION,
  type MobileTask,
  type TimerMilestone,
} from '@simply-life/shared'
import { Text, Chip, CloseButton } from '../src/ui'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { useFocusStore } from '../src/store/focusStore'
import { usePrefsStore } from '../src/store/prefsStore'
import { useDataStore } from '../src/store/dataStore'
import { useGamificationStore } from '../src/store/gamificationStore'
import { ExecuteTimerFace } from '../src/components/timer/ExecuteTimerFace'
import { useNeuroStore } from '../src/store/neuroStore'
import { useCareExtrasStore } from '../src/store/careExtrasStore'
import { useCalendarStore } from '../src/store/calendarStore'
import { useActionableTasks } from '../src/hooks/useActionableTasks'
import { cancelFocusEnd, scheduleFocusEnd } from '../src/lib/pushNotifications'
import { hapticLight } from '../src/lib/haptics'
import { useTimeLearning } from '../src/lib/timeLearning'
import { BodyCheckRow } from '../src/components/care/BodyCheckRow'
import { SilentFocusRow } from '../src/components/care/SilentFocusRow'
import { useCircleStore } from '../src/store/circleStore'
import { FocoFimSheet } from '../src/components/timer/FocoFimSheet'
import { AdiarSheet } from '../src/components/inicio/AdiarSheet'
import { safeBack } from '../src/lib/safeBack'

const PRESETS = [10, 15, 25, 30, 45, 60]

export default function FocoScreen()
{
  const { colors } = useTheme()
  const [bodyOpen, setBodyOpen] = useState(false)
  const buffer = useCareExtrasStore((s) => s.transitionBufferMin)
  const friends = useCircleStore((s) => s.friends)
  const userId = useAuthStore((s) => s.userId)
  const isGuest = useAuthStore((s) => s.isGuest)
  const router = useRouter()
  const params = useLocalSearchParams<{ taskId?: string | string[] }>()
  const prefs = usePrefsStore((s) => s.prefs)
  const tasks = useDataStore((s) => s.tasks) ?? []
  const toggleTaskDone = useDataStore((s) => s.toggleTaskDone)
  const toggleTaskCheck = useDataStore((s) => s.toggleTaskCheck)
  const [maisOpen, setMaisOpen] = useState(false)
  const [fim, setFim] = useState<'acabou' | 'encerrar' | null>(null)
  const [adiando, setAdiando] = useState<{ task: MobileTask; data: string | null } | null>(null)
  const grantXp = useGamificationStore((s) => s.grantXp)

  const remainingSec = useFocusStore((s) => s.remainingSec)
  const durationSec = useFocusStore((s) => s.durationSec)
  const running = useFocusStore((s) => s.running)
  const phase = useFocusStore((s) => s.phase)
  const cycles = useFocusStore((s) => s.cycles)
  const targetTaskId = useFocusStore((s) => s.targetTaskId)
  const completedFocusSessions = useFocusStore((s) => s.completedFocusSessions)
  const start = useFocusStore((s) => s.start)
  const pause = useFocusStore((s) => s.pause)
  const resume = useFocusStore((s) => s.resume)
  const reset = useFocusStore((s) => s.reset)
  const tick = useFocusStore((s) => s.tick)
  const setTargetTask = useFocusStore((s) => s.setTargetTask)
  const extend = useFocusStore((s) => s.extend)

  const timeAlerts = useNeuroStore((s) => s.timeAlerts)
  const hyperfocusGuardMin = useNeuroStore((s) => s.hyperfocusGuardMin)
  const estimateFactor = useNeuroStore((s) => s.estimateFactor)
  const hydrateNeuro = useNeuroStore((s) => s.hydrate)
  const calendarEvents = useCalendarStore((s) => s.events)
  const learning = useTimeLearning()
  const [milestone, setMilestone] = useState<TimerMilestone | null>(null)
  const prevElapsed = useRef(0)

  const lastAwarded = useRef(0)
  const actionable = useActionableTasks(tasks)
  const priority = useMemo(() => priorityTodayTasks(actionable, new Date(), 8), [actionable])
  const currentTask = useMemo(() =>
  {
    if (targetTaskId)
    {
      const found = tasks.find((t) => t.id === targetTaskId)
      if (found && found.status !== 'done') return found
    }
    return priority.find((p) => p.task.status !== 'done')?.task ?? null
  }, [targetTaskId, tasks, priority])

  const goalMin = Math.max(1, Math.round((durationSec || prefs.pomodoro_focus * 60) / 60))
  const display =
    phase === 'idle' && remainingSec === 0
      ? prefs.pomodoro_focus * 60
      : remainingSec || prefs.pomodoro_focus * 60

  useEffect(() =>
  {
    if (!running) return
    const t = setInterval(() => tick(), 1000)
    return () => clearInterval(t)
  }, [running, tick])

  useEffect(() =>
  {
    void hydrateNeuro()
  }, [hydrateNeuro])

  // cegueira temporal: avisa uma vez em cada marco (metade, faltam 5, fim, hiperfoco)
  const elapsedSec = durationSec > 0 ? durationSec - remainingSec : 0
  useEffect(() =>
  {
    if (phase !== 'focus')
    {
      prevElapsed.current = 0
      return
    }
    const hit = timerMilestonesCrossed(durationSec, prevElapsed.current, elapsedSec, { timeAlerts, hyperfocusGuardMin })
    prevElapsed.current = elapsedSec
    if (hit.length)
    {
      setMilestone(hit[hit.length - 1])
      hapticLight()
    }
  }, [elapsedSec, durationSec, phase, timeAlerts, hyperfocusGuardMin])

  // fim do timer avisa mesmo com o app fechado
  useEffect(() =>
  {
    if (running && phase === 'focus') void scheduleFocusEnd(remainingSec, currentTask?.titulo ?? null)
    else void cancelFocusEnd()
    // só quando liga/desliga, não a cada segundo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase])

  // relógio zerou com esta tela aberta: pergunta o que fazer com a tarefa
  const fimVisto = useRef(completedFocusSessions)
  useEffect(() =>
  {
    if (completedFocusSessions <= fimVisto.current) return
    fimVisto.current = completedFocusSessions
    if (currentTask) setFim('acabou')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [completedFocusSessions])

  useEffect(() =>
  {
    if (completedFocusSessions <= lastAwarded.current) return
    lastAwarded.current = completedFocusSessions
    grantXp(XP_FOCUS_SESSION, 'Sessão de foco', currentTask?.titulo ?? 'Deep work')
  }, [completedFocusSessions, grantXp, currentTask?.titulo])

  useEffect(() =>
  {
    const raw = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId
    if (raw) setTargetTask(raw)
  }, [params.taskId, setTargetTask])

  useEffect(() =>
  {
    // tarefa vinda pelo link (?taskId) tem prioridade: não sobrescrever com a sugestão
    const raw = Array.isArray(params.taskId) ? params.taskId[0] : params.taskId
    if (!raw && !targetTaskId && currentTask) setTargetTask(currentTask.id)
  }, [targetTaskId, currentTask, setTargetTask, params.taskId])

  // o que vem depois (agenda + tarefas encaixadas): transição sem susto
  const upcoming = useMemo(() =>
  {
    const day = buildVisualDay({
      date: localTodayIso(),
      tasks,
      events: calendarEvents,
      estimateFactor,
      transitionBufferMin: buffer,
    })
    return nowAndNext(day, new Date(), 2).next.find((b) => b.taskId !== currentTask?.id) ?? null
  }, [tasks, calendarEvents, estimateFactor, currentTask?.id, buffer])
  const taskMinutes = currentTask
    ? Math.max(5, Math.round((currentTask.estimativaMinutos || 25) * (1 - (currentTask.progresso || 0))
      * learnedFactorFor(currentTask.titulo, learning, estimateFactor) / 5) * 5)
    : null

  if (!userId) return <Redirect href="/login" />

  const onToggle = () =>
  {
    if (running)
    {
      pause()
      return
    }
    if (phase !== 'idle' && remainingSec > 0)
    {
      resume()
      return
    }
    start(Math.max(1, Math.round(display / 60)), 'focus', currentTask?.id ?? null)
  }

  const passo = currentTask ? passoAtual(currentTask.checklist) : null

  // encerra o foco (o tempo feito conta para aprender o seu ritmo) e sai
  const sair = () =>
  {
    reset(prefs.pomodoro_focus)
    void cancelFocusEnd()
    safeBack(router, '/')
  }

  const concluir = () =>
  {
    setFim(null)
    if (currentTask && currentTask.status !== 'done')
    {
      useFocusStore.getState().flush()
      void toggleTaskDone(currentTask.id, isGuest)
    }
    sair()
  }

  const proximoPasso = () =>
  {
    if (!currentTask) return
    const r = avancarPasso(currentTask.checklist)
    if (!r.feitoId) return
    void toggleTaskCheck(currentTask.id, r.feitoId, true, isGuest)
    // último passo fecha a tarefa: o foco dela acaba aqui
    if (!r.proximo) sair()
  }

  const maisDez = () =>
  {
    setFim(null)
    extend(MAIS_MINUTOS_FOCO)
    void scheduleFocusEnd(useFocusStore.getState().remainingSec, currentTask?.titulo ?? null)
  }

  const encerrar = () =>
  {
    if (running) pause()
    setFim('encerrar')
  }

  const fecharAdiar = () =>
  {
    const antes = adiando
    setAdiando(null)
    if (!antes) return
    const agora = useDataStore.getState().tasks.find((t) => t.id === antes.task.id)
    if (agora && agora.dataVencimento !== antes.data) sair()
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 40,
          gap: 20,
          width: '100%',
          maxWidth: 560,
          alignSelf: 'center',
        }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <CloseButton onPress={() => safeBack(router, '/')} size={44} />
          <View style={{ flex: 1 }} />
        </View>

        <View style={{ gap: 6 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={currentTask ? `Abrir ${currentTask.titulo}` : undefined}
            disabled={!currentTask}
            onPress={() =>
            {
              if (currentTask) router.push(`/task/${currentTask.id}`)
            }}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="section" numberOfLines={2}>
              {currentTask?.titulo ?? 'Nenhuma tarefa. Capture uma'}
            </Text>
          </Pressable>
          {currentTask ? (
            <Text variant="body" color={colors.inkMuted} numberOfLines={3} accessibilityLiveRegion="polite">
              {passo
                ? `Agora: ${passo.texto}`
                : `Comece por: ${textoDoPasso(currentTask.titulo, currentTask.checklist).toLowerCase()}.`}
            </Text>
          ) : null}
        </View>

        <ExecuteTimerFace
          title=""
          remainingSec={display}
          durationSec={durationSec || prefs.pomodoro_focus * 60}
          running={running}
          onToggle={onToggle}
        />

        {currentTask ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
            {passo ? (
              <Pressable
                accessibilityRole="button"
                onPress={proximoPasso}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, opacity: pressed ? 0.6 : 1 })}
              >
                <Icon name="checkmark" size={18} color={colors.brandInk} weight="regular" />
                <Text variant="label" color={colors.brandInk}>Próximo passo</Text>
              </Pressable>
            ) : <View />}
            <Pressable
              accessibilityRole="button"
              onPress={encerrar}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
            >
              <Text variant="label" color={colors.inkMuted}>Encerrar</Text>
            </Pressable>
          </View>
        ) : null}

        {milestone ? (
          <Pressable
            onPress={() => setMilestone(null)}
            accessibilityRole="alert"
            style={{
              minHeight: 44,
              paddingVertical: 8,
              flexDirection: 'row',
              gap: 8,
              alignItems: 'center',
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: colors.hairline,
            }}
          >
            <Icon name={milestone === 'hiperfoco' ? 'cafe-outline' : 'time-outline'} size={18} color={colors.axel} />
            <Text variant="body" style={{ flex: 1, fontSize: 14 }}>{TIMER_MILESTONE_COPY[milestone]}</Text>
            <Icon name="close" size={16} color={colors.dismiss} />
          </Pressable>
        ) : null}

        {milestone === 'hiperfoco' ? <BodyCheckRow /> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: maisOpen }}
          onPress={() => setMaisOpen(!maisOpen)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, alignSelf: 'flex-start' }}
        >
          <Text variant="label" color={colors.inkMuted}>Mais</Text>
          <Icon name={maisOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.inkMuted} />
        </Pressable>

        {maisOpen ? (
          <View style={{ gap: 20 }}>
            {phase === 'focus' && durationSec > 0 ? (
              <Text variant="bodyStrong" accessibilityLiveRegion="polite" style={{ fontVariant: ['tabular-nums'] }}>
                Restam {formatMinutesPt(Math.ceil(remainingSec / 60))} · já foram {formatMinutesPt(Math.floor(elapsedSec / 60))}
              </Text>
            ) : null}

            {upcoming ? (
              <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                Depois disso: {upcoming.titulo} às {Math.floor(upcoming.inicio / 60)}:{String(upcoming.inicio % 60).padStart(2, '0')}
                {upcoming.fixed ? ' (horário marcado)' : ''}
              </Text>
            ) : null}

            {milestone === 'hiperfoco' ? null : bodyOpen ? (
              <BodyCheckRow />
            ) : (
              <Pressable accessibilityRole="button" onPress={() => setBodyOpen(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text variant="body">Checar o corpo</Text>
              </Pressable>
            )}

            <SilentFocusRow friends={friends} compact />

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {taskMinutes && !PRESETS.includes(taskMinutes) ? (
                <Chip
                  label={`Tempo da tarefa · ${formatMinutesPt(taskMinutes)}`}
                  active={goalMin === taskMinutes && (running || phase !== 'idle')}
                  onPress={() => reset(taskMinutes)}
                />
              ) : null}
              {PRESETS.map((mins) => (
                <Chip
                  key={mins}
                  label={`${mins}m`}
                  active={goalMin === mins && (running || phase !== 'idle')}
                  onPress={() => reset(mins)}
                />
              ))}
            </View>

            <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
              {cycles} ciclo{cycles === 1 ? '' : 's'} hoje. Pause no botão. O setor cobre o tempo já feito.
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <FocoFimSheet
        visible={fim != null && currentTask != null}
        titulo={currentTask?.titulo ?? ''}
        acabou={fim === 'acabou'}
        podeConcluir={currentTask?.status !== 'done'}
        onConcluir={concluir}
        onAdiar={() =>
        {
          setFim(null)
          if (currentTask) setAdiando({ task: currentTask, data: currentTask.dataVencimento })
        }}
        onMais={maisDez}
        onClose={() => setFim(null)}
      />
      <AdiarSheet task={adiando?.task ?? null} onClose={fecharAdiar} />
    </SafeAreaView>
  )
}
