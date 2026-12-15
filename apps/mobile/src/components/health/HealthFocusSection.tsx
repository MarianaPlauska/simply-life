import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { usePrefsStore } from '../../store/prefsStore'

/** Apoio: sessão de foco direta, em linha plana sem card. */
export function HealthFocusSection()
{
  const { colors } = useTheme()
  const router = useRouter()
  const minutes = usePrefsStore((s) => s.prefs.pomodoro_focus) || 25

  return (
    <View style={{ borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Sessão de foco, ${minutes} minutos`}
        onPress={() => router.push('/foco')}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 52,
          paddingVertical: 10,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Icon name="timer" size={20} color={colors.inkMuted} weight="regular" />
        <Text variant="body" style={{ flex: 1 }}>
          Sessão de foco
        </Text>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          {minutes} min
        </Text>
        <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
      </Pressable>
    </View>
  )
}

