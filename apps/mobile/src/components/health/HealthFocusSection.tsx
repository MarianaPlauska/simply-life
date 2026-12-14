import { useRouter } from 'expo-router'
import { GroupedList, GroupedRow, RowGlyph } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { usePrefsStore } from '../../store/prefsStore'

/** Apoio: sessão de foco sem vídeo, usando o timer já existente. */
export function HealthFocusSection()
{
  const { colors } = useTheme()
  const router = useRouter()
  const minutes = usePrefsStore((s) => s.prefs.pomodoro_focus) || 25

  return (
    <GroupedList flat dividerLeft={40}>
      <GroupedRow
        leading={<RowGlyph plain name="timer" color={colors.inkMuted} />}
        title={`Sessão de foco · ${minutes} min`}
        onPress={() => router.push('/foco')}
      />
    </GroupedList>
  )
}
