import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { Text } from '../../ui'
import { CalmExerciseList } from '../calm/CalmExerciseList'
import { useTheme } from '../../theme/ThemeProvider'
import { usePrefsStore } from '../../store/prefsStore'
import { SettingsToggleRow } from '../settings/SettingsToggleRow'

/** Apoio: guias curtos de pausa + vibração opcional, em linhas planas. */
export function HealthCalmSection()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const hapticsOn = usePrefsStore((s) => s.prefs.calm_haptics_enabled !== false)
  const patch = usePrefsStore((s) => s.patch)

  return (
    <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
      <Text variant="caption" color={colors.inkMuted}>
        Acalmar agora
      </Text>
      <CalmExerciseList onPick={(route) => router.push(route as '/calm/box-breathing' | '/calm/grounding' | '/sobrecarga')} />
      <SettingsToggleRow
        icon="phone-portrait-outline"
        title="Vibração no ritmo"
        value={hapticsOn}
        onValueChange={(on) => void patch({ calm_haptics_enabled: on })}
      />
    </View>
  )
}

