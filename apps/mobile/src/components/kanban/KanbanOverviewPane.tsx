import { useMemo } from 'react'
import { View, Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '../../ui/Icon'
import {
  minutesToLabel,
  partitionTodayTimeline,
  classifyDueBucket,
  inferLifeCategory,
  type MobileTask,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { useCaptureStore } from '../../store/captureStore'

type Props = { tasks: MobileTask[] }

/**
 * Visão geral das tarefas em layout plano Android bancário (sem saudação de dashboard IA,
 * sem tiles pastéis 20px e sem cartões flutuantes).
 */
export function KanbanOverviewPane({ tasks }: Props)
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)
  const toggleTaskDone = useDataStore((s) => s.toggleTaskDone)
  const openCapture = useCaptureStore((s) => s.openCapture)

  const today = useMemo(() => partitionTodayTimeline(tasks), [tasks])
  const open = useMemo(() => tasks.filter((t) => t.status !== 'done'), [tasks])
  const overdue = useMemo(
    () => open.filter((t) => classifyDueBucket(t.dataVencimento, t.status) === 'vencido'),
    [open],
  )
  const week = useMemo(
    () => open.filter((t) => classifyDueBucket(t.dataVencimento, t.status) === 'esta_semana'),
    [open],
  )

  const stats = [
    { id: 'today', label: 'Hoje', value: today.length, tone: colors.ink },
    { id: 'week', label: 'Esta semana', value: week.length, tone: colors.ink },
    { id: 'overdue', label: 'Atrasadas', value: overdue.length, tone: overdue.length > 0 ? colors.danger : colors.ink },
    { id: 'all', label: 'Em aberto', value: open.length, tone: colors.ink },
  ]

  const projects = useMemo(() =>
  {
    const buckets: Record<string, MobileTask[]> = {
      importante: [],
      saude: [],
      crescimento: [],
      carreira: [],
    }
    for (const t of open)
    {
      const cat = inferLifeCategory(t)
      if (!buckets[cat]) buckets[cat] = []
      buckets[cat].push(t)
    }
    return Object.entries(buckets)
      .filter(([, list]) => list.length > 0)
      .map(([id, list]) => ({
        id,
        title:
          id === 'importante'
            ? 'Importante'
            : id === 'saude'
              ? 'Saúde'
              : id === 'crescimento'
                ? 'Crescimento'
                : 'Carreira',
        count: list.length,
        sample: list[0],
      }))
  }, [open])

  return (
    <View style={{ gap: space.lg }}>
      {/* Faixa numérica plana */}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: space.md,
          paddingVertical: space.sm,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      >
        {stats.map((s) => (
          <View key={s.id} style={{ flex: 1, minWidth: 80, gap: 2 }}>
            <Text variant="caption" color={colors.inkMuted}>
              {s.label}
            </Text>
            <Text
              variant="hero"
              color={s.tone}
              style={{ fontSize: 24, lineHeight: 28, fontVariant: ['tabular-nums'] }}
            >
              {s.value}
            </Text>
          </View>
        ))}
      </View>

      {/* Por área */}
      {projects.length > 0 ? (
        <View style={{ gap: 0 }}>
          <Text variant="section" style={{ paddingBottom: 6 }}>
            Por área
          </Text>
          {projects.map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="button"
              onPress={() => p.sample && router.push(`/task/${p.sample.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingVertical: 10,
                minHeight: 52,
                borderTopWidth: 1,
                borderTopColor: colors.hairline,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="bodyStrong">{p.title}</Text>
                {p.sample ? (
                  <Text variant="caption" muted numberOfLines={1}>
                    Próxima: {p.sample.titulo}
                  </Text>
                ) : null}
              </View>
              <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                {p.count}
              </Text>
              <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {/* Tarefas de hoje */}
      <View style={{ gap: 0 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 6 }}>
          <Text variant="section">Tarefas de hoje</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => openCapture('task')}
            style={{ minHeight: 40, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.brandInk}>
              + Nova
            </Text>
          </Pressable>
        </View>

        {today.length === 0 ? (
          <Text
            variant="body"
            color={colors.inkMuted}
            style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.hairline }}
          >
            Nada marcado para hoje.
          </Text>
        ) : (
          today.map((t) => (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              onPress={() => router.push(`/task/${t.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: colors.hairline,
                minHeight: 52,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel="Concluir"
                onPress={() => void toggleTaskDone(t.id, isGuest)}
                hitSlop={8}
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 1.5,
                  borderColor: colors.hairlineStrong,
                }}
              />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="body" numberOfLines={1}>
                  {t.titulo}
                </Text>
                {t.horaMinutos != null ? (
                  <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                    {minutesToLabel(t.horaMinutos)}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))
        )}
      </View>
    </View>
  )
}
