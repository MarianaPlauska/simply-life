import { useEffect, useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { CALM_EXERCISES, TCC_JOURNEYS } from '@simply-life/shared'
import { Text } from '../../../ui'
import { Icon } from '../../../ui/Icon'
import { useTheme } from '../../../theme/ThemeProvider'
import { useWorkspace } from '../../../layout/useWorkspace'
import { usePrefsStore } from '../../../store/prefsStore'
import { loadRecentTccItems, type TccRecentItem } from '../../../lib/tccPersist'
import { WebHoverable } from '../../dashboard/web/WebHoverable'
import { webStyle } from '../../dashboard/web/webStyle'
import { HealthNeuroFocusPanel } from '../HealthNeuroFocusPanel'
import { SettingsToggleRow } from '../../settings/SettingsToggleRow'
import { recentKindLabel, recentLabel } from './tccRecent'

const CALM_ICONS: Record<string, keyof typeof Icon.glyphMap> = {
  box_breathing: 'pulse',
  grounding_54321: 'leaf-outline',
  sobrecarga: 'volume-mute',
}

const TCC_ICONS: Record<string, keyof typeof Icon.glyphMap> = {
  thought_record: 'create-outline',
  behavioral_activation: 'walk-outline',
  gradual_exposure: 'trending-up-outline',
}

/** Linha plana clicável de guia: ícone monocromático, título e duração em tabular-nums. */
function GuideRow({ icon, title, meta, first, onPress }: {
  icon: keyof typeof Icon.glyphMap
  title: string
  meta: string
  first?: boolean
  onPress: () => void
})
{
  const { colors } = useTheme()
  return (
    <WebHoverable
      onPress={onPress}
      accessibilityLabel={title}
      style={(hovered) => webStyle({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 50,
        paddingVertical: 10,
        paddingHorizontal: 4,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.hairline,
        opacity: hovered ? 0.78 : 1,
        cursor: 'pointer',
      })}
    >
      <Icon name={icon} size={20} color={colors.inkMuted} weight="regular" />
      <Text variant="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
        {title}
      </Text>
      <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
        {meta}
      </Text>
      <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
    </WebHoverable>
  )
}

/** Saúde → Apoio no computador: layout plano com divisórias 1px, sem cards pesados. */
export function HealthApoioDesk()
{
  const { colors, space } = useTheme()
  const { width } = useWorkspace()
  const router = useRouter()
  const wideGrid = width >= 1100
  const minutes = usePrefsStore((s) => s.prefs.pomodoro_focus) || 25
  const hapticsOn = usePrefsStore((s) => s.prefs.calm_haptics_enabled !== false)
  const patch = usePrefsStore((s) => s.patch)
  const [recent, setRecent] = useState<TccRecentItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() =>
  {
    let alive = true
    void loadRecentTccItems(8).then((items) =>
    {
      if (!alive) return
      setRecent(items)
      setLoading(false)
    })
    return () =>
    {
      alive = false
    }
  }, [])

  return (
    <View
      style={webStyle({
        display: 'grid',
        gridTemplateColumns: wideGrid ? 'repeat(2, minmax(0, 1fr))' : 'minmax(0, 1fr)',
        gap: space.xl,
        alignItems: 'start',
      })}
    >
      <View style={{ gap: space.lg }}>
        <View style={{ gap: 6, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Icon name="call" size={18} color={colors.inkMuted} weight="regular" />
              <Text variant="bodyStrong">Apoio 24h</Text>
            </View>
            <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
              CVV 188 · SAMU 192
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => void Linking.openURL('tel:188').catch(() => undefined)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name="call-outline" size={16} color={colors.brandInk} />
              <Text variant="label" color={colors.brandInk} style={{ fontVariant: ['tabular-nums'] }}>
                Ligar 188
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => void Linking.openURL('https://www.cvv.org.br')}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name="globe-outline" size={16} color={colors.inkMuted} />
              <Text variant="label" color={colors.inkMuted}>
                Site do CVV
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={{ gap: 4, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <Text variant="caption" color={colors.inkMuted}>
            Acalmar agora
          </Text>
          {CALM_EXERCISES.map((ex, idx) => (
            <GuideRow
              key={ex.id}
              first={idx === 0}
              icon={CALM_ICONS[ex.id] ?? 'leaf-outline'}
              title={ex.title}
              meta={`${ex.durationMin} min`}
              onPress={() => router.push(ex.route as '/calm/box-breathing' | '/calm/grounding' | '/sobrecarga')}
            />
          ))}
          <SettingsToggleRow
            icon="phone-portrait-outline"
            title="Vibração no ritmo"
            value={hapticsOn}
            onValueChange={(on) => void patch({ calm_haptics_enabled: on })}
          />
        </View>

        <View style={{ gap: 4, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <Text variant="caption" color={colors.inkMuted}>
            Exercícios de TCC
          </Text>
          {TCC_JOURNEYS.map((j, idx) => (
            <GuideRow
              key={j.id}
              first={idx === 0}
              icon={TCC_ICONS[j.id] ?? 'create-outline'}
              title={j.title}
              meta={`${j.durationMin} min`}
              onPress={() => router.push(j.route as '/tcc/thought-record' | '/tcc/behavioral-activation' | '/tcc/gradual-exposure')}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: space.lg }}>
        <View style={{ gap: 4, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <Text variant="caption" color={colors.inkMuted}>
            Foco
          </Text>
          <GuideRow
            first
            icon="timer"
            title="Sessão de foco"
            meta={`${minutes} min`}
            onPress={() => router.push('/foco')}
          />
        </View>

        <HealthNeuroFocusPanel bare />

        {!loading && recent.length > 0 ? (
          <View style={{ gap: 4, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Text variant="caption" color={colors.inkMuted}>
              Registros recentes
            </Text>
            {recent.map((row, idx) => (
              <View
                key={`${row.kind}-${row.entry.id}`}
                style={{
                  flexDirection: 'row',
                  alignItems: 'baseline',
                  gap: 12,
                  paddingVertical: 10,
                  borderTopWidth: idx > 0 ? 1 : 0,
                  borderTopColor: colors.hairline,
                }}
              >
                <Text variant="body" numberOfLines={1} style={{ flex: 1, minWidth: 0 }}>
                  {recentLabel(row)}
                </Text>
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {recentKindLabel(row)} · {new Date(row.entry.createdAt).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  )
}

