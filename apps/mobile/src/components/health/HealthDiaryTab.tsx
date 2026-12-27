import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  localTodayIso,
  aggregateHumorByDay,
  buildMoodDistribution,
  weeklyMoodReview,
  isSoftMoodDay,
  AGUA_META_COPOS,
  moodGoalPeriodStats,
  type HumorRegistro,
} from '@simply-life/shared'
import { GroupedList, GroupedRow, RowGlyph } from '../../ui'
import { confirmDestructive } from '../../lib/confirmDestructive'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { usePrefsStore } from '../../store/prefsStore'
import { useBodyWeekStore } from '../../store/bodyWeekStore'
import { MoodGoalAlertCard } from '../dashboard/MoodGoalAlertCard'
import { HealthDiaryStudio } from './diary/HealthDiaryStudio'
import { DiaryDaySummary } from './diary/DiaryDaySummary'
import { HealthDiaryDesk } from './diary/HealthDiaryDesk'
import { Panel } from '../../ui/Panel'
import { useWebDesk } from '../dashboard/web/webBox'

const NOTES_WAIT = 'Anotação do dia'

function humorIso(h: HumorRegistro): string
{
  return (h.data || '').slice(0, 10)
}

export function HealthDiaryTab()
{
  const router = useRouter()
  const { colors } = useTheme()
  const humor = useDataStore((s) => s.humor)
  const addHumor = useDataStore((s) => s.addHumor)
  const clearHumorNote = useDataStore((s) => s.clearHumorNote)
  const waterWeekDays = useDataStore((s) => s.waterWeekDays)
  const sleepHours = useBodyWeekStore((s) => s.sleepHours)
  const isGuest = useAuthStore((s) => s.isGuest)
  const lifeGoal = usePrefsStore((s) => s.prefs.life_goal)
  const [nota, setNota] = useState('')
  const desk = useWebDesk()
  const goalStats = useMemo(() => moodGoalPeriodStats(humor, lifeGoal), [humor, lifeGoal])
  const goalAlert = Boolean(goalStats && goalStats.alertLevel !== 'none')

  const slices = useMemo(() => buildMoodDistribution(humor), [humor])
  const agregados = useMemo(() => aggregateHumorByDay(humor), [humor])
  const total = humor.length
  const dia = localTodayIso()
  const last = useMemo(
    () => humor.find((h) => humorIso(h) === dia) ?? null,
    [humor, dia],
  )
  const week = useMemo(() => weeklyMoodReview(humor), [humor])
  const comNota = useMemo(
    () =>
      // todas as notas, da mais nova para a mais antiga (a tela pagina de 10 em 10)
      [...humor]
        .filter((h) => humorIso(h) && (h.nota || '').trim())
        .sort((a, b) => (humorIso(b) ?? '').localeCompare(humorIso(a) ?? '')),
    [humor],
  )

  const habitCorrelation = useMemo(() =>
  {
    const humorByDate = new Map(
      humor
        .map((h) => [humorIso(h), h.humor] as const)
        .filter(([iso]) => Boolean(iso)),
    )
    const split = (days: Record<string, number>, meta: number) =>
    {
      const good: number[] = []
      const bad: number[] = []
      for (const [iso, value] of Object.entries(days))
      {
        const m = humorByDate.get(iso)
        if (m == null) continue
        if (value >= meta) good.push(m)
        else bad.push(m)
      }
      const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null)
      return { good: avg(good), bad: avg(bad), goodCount: good.length, badCount: bad.length }
    }
    const sleep = split(sleepHours, 7)
    const water = split(waterWeekDays, Math.round(AGUA_META_COPOS * 0.7))
    const hasSleep = sleep.good != null && sleep.bad != null
    const hasWater = water.good != null && water.bad != null
    if (!hasSleep && !hasWater) return null
    return { sleep, water }
  }, [humor, sleepHours, waterWeekDays])

  const saveNote = () =>
  {
    const texto = nota.trim()
    if (!texto) return
    void addHumor(last?.humor ?? 3, texto, isGuest)
    setNota('')
  }

  const clearNote = (id: number) =>
  {
    confirmDestructive(
      'Apagar este texto',
      'O humor do dia fica. Só sai o que você escreveu.',
      () =>
      {
        void clearHumorNote(id, isGuest)
      },
      'Apagar',
    )
  }

  const softMode = isSoftMoodDay(humor)

  const alertSlot = softMode ? (
    <GroupedList flat dividerLeft={40}>
      <GroupedRow
        leading={<RowGlyph plain name="leaf" color={colors.inkMuted} />}
        title="Modo suave ativo na aba Hoje"
        subtitleLines={2}
      />
    </GroupedList>
  ) : undefined

  const studioProps = {
    alertSlot,
    daySlot: <DiaryDaySummary />,
    last,
    prompt: NOTES_WAIT,
    nota,
    onNotaChange: setNota,
    onMood: (m: number) => void addHumor(m, nota.trim() || undefined, isGuest),
    onSaveNote: saveNote,
    onOpenNotes: () => router.push('/diario?visao=anotacoes' as never),
    onClearNote: clearNote,
    total,
    slices,
    days: agregados,
    week,
    comNota,
    habits: habitCorrelation,
  }

  // computador: grade de painéis; celular segue com o diário em pilha
  if (desk)
  {
    return (
      <View style={{ gap: 16 }}>
        {goalAlert ? (
          <Panel>
            <MoodGoalAlertCard humor={humor} goal={lifeGoal} inline />
          </Panel>
        ) : null}
        <HealthDiaryDesk {...studioProps} />
      </View>
    )
  }

  return (
    <View style={{ gap: 16 }}>
      <MoodGoalAlertCard humor={humor} goal={lifeGoal} inline />
      <HealthDiaryStudio
        alertSlot={alertSlot}
        daySlot={<DiaryDaySummary />}
        last={last}
          prompt="Anotação do dia"
        nota={nota}
        onNotaChange={setNota}
        onMood={(m) => void addHumor(m, nota.trim() || undefined, isGuest)}
        onSaveNote={saveNote}
        onOpenNotes={() => router.push('/diario?visao=anotacoes' as never)}
        onClearNote={clearNote}
        total={total}
        slices={slices}
        days={agregados}
        week={week}
        comNota={comNota}
        habits={habitCorrelation}
      />
    </View>
  )
}
