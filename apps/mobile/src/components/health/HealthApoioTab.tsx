import { useCallback, useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { TCC_JOURNEYS } from '@simply-life/shared'
import { Text } from '../../ui'
import { Icon, type IconName } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { CrisisSupportCard } from './CrisisSupportCard'
import { HealthCalmSection } from './HealthCalmSection'
import { HealthFocusSection } from './HealthFocusSection'
import { HealthNeuroFocusPanel } from './HealthNeuroFocusPanel'
import { loadRecentTccItems, type TccRecentItem } from '../../lib/tccPersist'
import { recentKindLabel, recentLabel } from './web/tccRecent'
import { useWebDesk } from '../dashboard/web/webBox'
import { HealthApoioDesk } from './web/HealthApoioDesk'

const TCC_ICONS: Record<string, IconName> = {
  thought_record: 'create-outline',
  behavioral_activation: 'walk-outline',
  gradual_exposure: 'trending-up-outline',
}

/** Saúde → Apoio: CVV, pausas, foco, TCC e preferências em linhas planas. */
export function HealthApoioTab()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const [recent, setRecent] = useState<TccRecentItem[]>([])
  const [loading, setLoading] = useState(true)
  const desk = useWebDesk()

  const reload = useCallback(async () =>
  {
    setLoading(true)
    setRecent(await loadRecentTccItems(8))
    setLoading(false)
  }, [])

  useEffect(() =>
  {
    void reload()
  }, [reload])

  if (desk) return <HealthApoioDesk />

  return (
    <View style={{ gap: space.md }}>
      <CrisisSupportCard />
      <HealthCalmSection />
      <HealthFocusSection />

      <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
        <Text variant="caption" color={colors.inkMuted}>
          Exercícios de TCC
        </Text>
        {TCC_JOURNEYS.map((journey, idx) => (
          <Pressable
            key={journey.id}
            accessibilityRole="button"
            accessibilityLabel={journey.title}
            onPress={() => router.push(journey.route as '/tcc/thought-record' | '/tcc/behavioral-activation' | '/tcc/gradual-exposure')}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minHeight: 52,
              paddingVertical: 10,
              borderTopWidth: idx > 0 ? 1 : 0,
              borderTopColor: colors.hairline,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Icon name={TCC_ICONS[journey.id] ?? 'create-outline'} size={20} color={colors.inkMuted} weight="regular" />
            <Text variant="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
              {journey.title}
            </Text>
            <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
              {journey.durationMin} min
            </Text>
            <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
          </Pressable>
        ))}
      </View>

      {!loading && recent.length > 0 ? (
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
          <Text variant="caption" color={colors.inkMuted}>
            Registros recentes
          </Text>
          {recent.map((row, idx) => (
            <View
              key={`${row.kind}-${row.entry.id}`}
              style={{
                paddingVertical: 10,
                gap: 2,
                borderTopWidth: idx > 0 ? 1 : 0,
                borderTopColor: colors.hairline,
              }}
            >
              <Text variant="body" numberOfLines={1}>
                {recentLabel(row)}
              </Text>
              <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                {recentKindLabel(row)} · {new Date(row.entry.createdAt).toLocaleDateString('pt-BR', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <HealthNeuroFocusPanel bare />
    </View>
  )
}

