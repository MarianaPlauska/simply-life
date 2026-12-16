import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  DEFAULT_PLAYABLE_ROUTINES,
  estimatedFinishHHMM,
  routineTotalMinutes,
  type PlayableRoutine,
} from '@simply-life/shared'
import { PrimaryButton, Screen, Text } from '../src/ui'
import { StackHeader } from '../src/components/layout/StackHeader'
import { useTheme } from '../src/theme/ThemeProvider'
import { useHealthExtrasStore } from '../src/store/healthExtrasStore'

function formatMMSS(totalSeconds: number): string
{
  const safe = Math.max(0, Math.round(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

/** Player sequencial de rotina (1 passo por vez, timer calmo, hora estimada de término). */
export default function RotinaPlayScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const hydrateExtras = useHealthExtrasStore((s) => s.hydrate)
  const storedRoutines = useHealthExtrasStore((s) => s.playableRoutines)
  const routines = storedRoutines.length > 0 ? storedRoutines : DEFAULT_PLAYABLE_ROUTINES

  const [activeId, setActiveId] = useState<string | null>(null)
  const [stepIdx, setStepIdx] = useState(0)
  const [secLeft, setSecLeft] = useState(0)
  const [paused, setPaused] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() =>
  {
    void hydrateExtras()
  }, [hydrateExtras])

  const activeRoutine: PlayableRoutine | null = useMemo(
    () => routines.find((r) => r.id === activeId) ?? null,
    [routines, activeId],
  )

  useEffect(() =>
  {
    if (!activeRoutine || done || paused) return
    const timer = setInterval(() =>
    {
      setSecLeft((cur) => (cur > 0 ? cur - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [activeRoutine, done, paused])

  const startRoutine = (routine: PlayableRoutine) =>
  {
    const first = routine.passos[0]
    if (!first) return
    setActiveId(routine.id)
    setStepIdx(0)
    setSecLeft(Math.max(1, first.minutos) * 60)
    setPaused(false)
    setDone(false)
  }

  const advanceStep = () =>
  {
    if (!activeRoutine) return
    const nextIdx = stepIdx + 1
    if (nextIdx >= activeRoutine.passos.length)
    {
      setDone(true)
      setPaused(false)
      return
    }
    const nextStep = activeRoutine.passos[nextIdx]!
    setStepIdx(nextIdx)
    setSecLeft(Math.max(1, nextStep.minutos) * 60)
    setPaused(false)
  }

  const futureSeconds = useMemo(() =>
  {
    if (!activeRoutine || done) return 0
    return activeRoutine.passos
      .slice(stepIdx + 1)
      .reduce((acc, s) => acc + Math.max(1, Math.round(s.minutos || 1)) * 60, 0)
  }, [activeRoutine, stepIdx, done])

  const finishHHMM = estimatedFinishHHMM(new Date(), secLeft + futureSeconds)

  if (activeRoutine && done)
  {
    return (
      <Screen scroll tabBarInset={false}>
        <StackHeader title={activeRoutine.titulo} />
        <View style={{ gap: space.lg, paddingTop: space.lg }}>
          <Text variant="hero">Rotina concluída</Text>
          <Text variant="body" color={colors.inkMuted}>
            Um passo de cada vez. Tudo feito por aqui.
          </Text>
          <PrimaryButton
            label="Voltar"
            onPress={() =>
            {
              setActiveId(null)
              setDone(false)
            }}
          />
          <PrimaryButton label="Ir para Hábitos" variant="secondary" onPress={() => router.back()} />
        </View>
      </Screen>
    )
  }

  if (activeRoutine)
  {
    const currentStep = activeRoutine.passos[stepIdx]
    const totalSteps = activeRoutine.passos.length
    return (
      <Screen scroll tabBarInset={false}>
        <StackHeader title={activeRoutine.titulo} />
        <View style={{ gap: space.lg, paddingTop: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
              Passo {stepIdx + 1} de {totalSteps}
            </Text>
            <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
              Termina por volta de {finishHHMM}
            </Text>
          </View>

          <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.lg }}>
            <Text variant="section" style={{ fontSize: 26, lineHeight: 32 }}>
              {currentStep?.titulo ?? ''}
            </Text>
            <Text variant="hero" style={{ fontSize: 48, lineHeight: 56, fontVariant: ['tabular-nums'] }}>
              {formatMMSS(secLeft)}
            </Text>
          </View>

          <View style={{ gap: space.sm }}>
            <PrimaryButton label="Concluir passo" onPress={advanceStep} />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label={paused ? 'Retomar' : 'Pausar'}
                  variant="secondary"
                  onPress={() => setPaused((p) => !p)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <PrimaryButton
                  label="+2 min"
                  variant="secondary"
                  onPress={() => setSecLeft((s) => s + 120)}
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={advanceStep}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text variant="caption" color={colors.inkMuted}>Pular este passo</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setActiveId(null)}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text variant="caption" color={colors.inkMuted}>Trocar rotina</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Screen>
    )
  }

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader title="Rotina passo a passo" />
      <View style={{ gap: space.md }}>
        <Text variant="body" color={colors.inkMuted}>
          Siga uma sequência com um passo por vez, sem pressa e com horário previsto de término.
        </Text>
        {routines.map((routine, idx) => (
          <View
            key={routine.id}
            style={{
              gap: 8,
              paddingTop: space.md,
              borderTopWidth: idx > 0 ? 1 : 0,
              borderTopColor: colors.hairline,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
              <Text variant="section" style={{ flex: 1 }}>{routine.titulo}</Text>
              <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {routineTotalMinutes(routine.passos)} min · {routine.passos.length} passos
              </Text>
            </View>
            <Text variant="caption" color={colors.inkMuted}>
              {routine.passos.map((p) => p.titulo).join(' · ')}
            </Text>
            <PrimaryButton label="Iniciar" onPress={() => startRoutine(routine)} />
          </View>
        ))}
      </View>
    </Screen>
  )
}
