import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import type { MobileTask } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useBoardReplanStore } from '../../store/boardReplanStore'
import { useOrchestratorPrefsStore } from '../../store/orchestratorPrefsStore'

type Props = {
  tasks: MobileTask[]
  onDone?: () => void
}

/** Ações planas de organização de datas dentro do menu de Tarefas (sem modal duplo nem ícone de IA). */
export function KanbanOrchestratorBar({ tasks, onDone }: Props)
{
  const { colors } = useTheme()
  const router = useRouter()
  const running = useBoardReplanStore((s) => s.running)
  const run = useBoardReplanStore((s) => s.run)
  const autoReplan = useOrchestratorPrefsStore((s) => s.autoReplan)
  const patchPrefs = useOrchestratorPrefsStore((s) => s.patch)
  const temAbertas = tasks.some((t) => t.status !== 'done')

  return (
    <View
      style={{
        marginTop: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
      }}
    >
      <Text variant="caption" color={colors.inkMuted} style={{ paddingBottom: 4 }}>
        Datas e rotina
      </Text>

      <Pressable
        accessibilityRole="button"
        onPress={() =>
        {
          onDone?.()
          router.push('/planejar-amanha')
        }}
        style={({ pressed }) => ({
          minHeight: 48,
          justifyContent: 'center',
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Text variant="body">Rotina de amanhã</Text>
      </Pressable>

      {temAbertas ? (
        <Pressable
          accessibilityRole="button"
          disabled={running}
          onPress={() =>
          {
            onDone?.()
            void run('manual')
          }}
          style={({ pressed }) => ({
            minHeight: 48,
            justifyContent: 'center',
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
            opacity: running || pressed ? 0.55 : 1,
          })}
        >
          <Text variant="body">
            {running ? 'Distribuindo datas...' : 'Distribuir atrasadas na semana'}
          </Text>
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ checked: autoReplan }}
        onPress={() => patchPrefs({ autoReplan: !autoReplan })}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Text variant="body">Ajuste automático de datas</Text>
        <Text variant="caption" color={autoReplan ? colors.brandInk : colors.inkMuted}>
          {autoReplan ? 'Ligado' : 'Desligado'}
        </Text>
      </Pressable>
    </View>
  )
}
