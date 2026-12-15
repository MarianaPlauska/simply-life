import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { SettingsToggleRow } from '../settings/SettingsToggleRow'
import { useTheme } from '../../theme/ThemeProvider'
import { usePrefsStore } from '../../store/prefsStore'
import { GAMIFICATION_MODE_OPTIONS, type GamificationMode } from '@simply-life/shared'

/** Apoio foco / TDAH em linhas planas, sem cards nem pílulas. */
export function HealthNeuroFocusPanel({ bare = false }: { bare?: boolean } = {})
{
  const { colors, space } = useTheme()
  const prefs = usePrefsStore((s) => s.prefs)
  const patch = usePrefsStore((s) => s.patch)
  const router = useRouter()
  const modoAtual = prefs.gamification_mode || 'calm'

  return (
    <View
      style={{
        gap: 4,
        borderTopWidth: bare ? 1 : 0,
        borderTopColor: colors.hairline,
        paddingTop: bare ? space.sm : 0,
      }}
    >
      <Text variant="caption" color={colors.inkMuted}>
        Foco e neurodivergência
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Meu jeito de funcionar"
        onPress={() => router.push('/meu-jeito')}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 52,
          paddingVertical: 10,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Icon name="options-outline" size={20} color={colors.inkMuted} weight="regular" />
        <Text variant="body" style={{ flex: 1 }}>
          Meu jeito de funcionar
        </Text>
        <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
      </Pressable>

      <SettingsToggleRow
        icon="flash-outline"
        title="Apoio para foco / TDAH"
        value={Boolean(prefs.adhd_support)}
        onValueChange={(on) =>
        {
          void patch({ adhd_support: on })
        }}
      />

      <View
        style={{
          gap: 6,
          paddingTop: 10,
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
        }}
      >
        <Text variant="caption" color={colors.inkMuted}>
          Como o dia aparece
        </Text>
        <View style={{ flexDirection: 'row', gap: 20, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
          {GAMIFICATION_MODE_OPTIONS.map((opt) =>
          {
            const active = modoAtual === opt.id
            return (
              <Pressable
                key={opt.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => void patch({ gamification_mode: opt.id as GamificationMode })}
                style={({ pressed }) => ({
                  minHeight: 44,
                  justifyContent: 'center',
                  borderBottomWidth: active ? 2 : 0,
                  borderBottomColor: colors.brand,
                  marginBottom: -1,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <Text variant="label" color={active ? colors.ink : colors.inkMuted}>
                  {opt.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>
    </View>
  )
}

