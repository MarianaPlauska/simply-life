import { View } from 'react-native'
import { Tabs, Redirect } from 'expo-router'
import { TabBarWithFab } from '../../src/components/TabBarWithFab'
import { CaptureSheet } from '../../src/components/CaptureSheet'
import { NovaEntradaSheet } from '../../src/components/captura/NovaEntradaSheet'
import { useCaptureStore } from '../../src/store/captureStore'
import { CalmQuickFab } from '../../src/components/calm/CalmQuickFab'
import { DesktopSidebar } from '../../src/components/layout/DesktopSidebar'
import { useTheme } from '../../src/theme/ThemeProvider'
import { useWorkspace } from '../../src/layout/useWorkspace'
import { useDataSync } from '../../src/hooks/useDataSync'
import { useBoardAutoReplan } from '../../src/hooks/useBoardAutoReplan'
import { useTaskCompletionLog } from '../../src/hooks/useTaskCompletionLog'
import { useTaskAvisos } from '../../src/hooks/useTaskAvisos'
import { useDayCompanion } from '../../src/hooks/useTodayVisualDay'
import { useSharedGoalContributions } from '../../src/hooks/useSharedGoalContributions'
import { useLeagueXpSync } from '../../src/hooks/useLeagueXpSync'
import { BoardReplanToast } from '../../src/components/kanban/BoardReplanToast'
import { useAuthStore } from '../../src/store/authStore'
import { SetupGuard } from '../../src/components/auth/SetupGuard'

export default function TabsLayout()
{
  const { colors } = useTheme()
  const { showRail } = useWorkspace()
  const captureOpen = useCaptureStore((s) => s.open)
  const captureStudio = useCaptureStore((s) => s.studio)
  const captureKind = useCaptureStore((s) => s.kind)
  const gastoDetalhado = captureOpen && captureStudio && captureKind === 'expense'
  const userId = useAuthStore((s) => s.userId)
  const mfaPending = useAuthStore((s) => s.mfaPendingFactorId)
  useDataSync()
  useBoardAutoReplan()
  useTaskCompletionLog()
  useTaskAvisos()
  useDayCompanion()
  useSharedGoalContributions()
  useLeagueXpSync()

  if (!userId || mfaPending)
  {
    return <Redirect href="/login" />
  }

  return (
    <SetupGuard>
    <View
      style={{
        flex: 1,
        flexDirection: showRail ? 'row' : 'column',
        backgroundColor: colors.canvas,
        alignItems: showRail ? 'stretch' : undefined,
      }}
    >
      {showRail ? <DesktopSidebar /> : null}
      <View style={{ flex: 1, minWidth: 0, height: '100%' }}>
        <Tabs
          tabBar={(props) => (showRail ? null : <TabBarWithFab {...props} />)}
          screenOptions={{
            headerShown: false,
            sceneStyle: { backgroundColor: colors.canvas, flex: 1 },
          }}
        >
          <Tabs.Screen name="index" options={{ title: 'Início' }} />
          <Tabs.Screen name="kanban" options={{ title: 'Tarefas' }} />
          <Tabs.Screen name="saude" options={{ title: 'Saúde' }} />
          <Tabs.Screen name="financeiro" options={{ title: 'Carteira' }} />
          <Tabs.Screen name="diario" options={{ title: 'Diário' }} />
        </Tabs>
        {showRail ? null : <CalmQuickFab />}
        <BoardReplanToast />
      </View>
      {gastoDetalhado ? <CaptureSheet /> : <NovaEntradaSheet />}
    </View>
    </SetupGuard>
  )
}
