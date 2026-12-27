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
import { Icon, Screen, Text } from '../src/ui'
import { useTheme } from '../src/theme/ThemeProvider'
import { useHealthExtrasStore } from '../src/store/healthExtrasStore'
import { safeBack } from '../src/lib/safeBack'

function formatMMSS(totalSeconds: number): string
{
  const safe = Math.max(0, Math.round(totalSeconds))
  const m = Math.floor(safe / 60)
  const s = safe % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function TopoPlano({ titulo, onBack }: { titulo: string; onBack: () => void })
{
  const { colors, space } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingTop: space.sm,
        paddingBottom: space.sm,
        marginBottom: space.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        onPress={onBack}
        hitSlop={8}
        style={({ pressed }) => ({
          width: 44,
          height: 44,
          marginLeft: -10,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: pressed ? 0.6 : 1,
        })}
      >
        <Icon name="chevron-back" size={22} color={colors.ink} />
      </Pressable>
      <Text variant="section" numberOfLines={1} style={{ flex: 1 }}>
        {titulo}
      </Text>
    </View>
  )
}

/** Sequência de rotina passo a passo, plana e sem botões grandes. */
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
        <TopoPlano
          titulo={activeRoutine.titulo}
          onBack={() =>
          {
            setActiveId(null)
            setDone(false)
          }}
        />
        <View style={{ gap: space.md, paddingTop: space.sm }}>
          <Text variant="section">Rotina concluída</Text>
          <View style={{ flexDirection: 'row', gap: 20 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
              {
                setActiveId(null)
                setDone(false)
              }}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" color={colors.brandInk}>Ver rotinas</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => safeBack(router, '/(tabs)')}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" color={colors.inkMuted}>Fechar</Text>
            </Pressable>
          </View>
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
        <TopoPlano titulo={activeRoutine.titulo} onBack={() => setActiveId(null)} />
        <View style={{ gap: space.lg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
              Passo {stepIdx + 1}/{totalSteps}
            </Text>
            <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
              Término ~{finishHHMM}
            </Text>
          </View>

          <View style={{ gap: space.xs, paddingVertical: space.md, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.hairline }}>
            <Text variant="section">
              {currentStep?.titulo ?? ''}
            </Text>
            <Text variant="hero" style={{ fontSize: 44, lineHeight: 52, fontVariant: ['tabular-nums'] }}>
              {formatMMSS(secLeft)}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 22 }}>
            <Pressable
              accessibilityRole="button"
              onPress={advanceStep}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="bodyStrong" color={colors.brandInk}>Concluir passo</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setPaused((p) => !p)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" color={colors.ink}>{paused ? 'Retomar' : 'Pausar'}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSecLeft((s) => s + 120)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>+2 min</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={advanceStep}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" color={colors.inkMuted}>Pular</Text>
            </Pressable>
          </View>
        </View>
      </Screen>
    )
  }

  return (
    <Screen scroll tabBarInset={false}>
      <TopoPlano titulo="Rotinas" onBack={() => safeBack(router, '/(tabs)')} />
      <View style={{ gap: 0 }}>
        {routines.map((routine, idx) => (
          <Pressable
            key={routine.id}
            accessibilityRole="button"
            onPress={() => startRoutine(routine)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              minHeight: 56,
              borderTopWidth: idx > 0 ? 1 : 0,
              borderTopColor: colors.hairline,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text variant="bodyStrong">{routine.titulo}</Text>
              <Text variant="caption" color={colors.inkMuted} numberOfLines={2}>
                {routine.passos.map((p) => p.titulo).join(' · ')}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text variant="caption" color={colors.brandInk}>
                Iniciar
              </Text>
              <Text variant="micro" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {routineTotalMinutes(routine.passos)} min
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}
