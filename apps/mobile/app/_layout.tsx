import { useEffect, useMemo } from 'react'
import { DarkTheme, DefaultTheme, ThemeProvider as NavThemeProvider } from '@react-navigation/native'
import { View, ActivityIndicator, AppState, Platform } from 'react-native'
import { Stack, usePathname } from 'expo-router'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import * as NavigationBar from 'expo-navigation-bar'
import { useFonts, Lexend_400Regular, Lexend_500Medium, Lexend_600SemiBold, Lexend_700Bold } from '@expo-google-fonts/lexend'
import { Fraunces_500Medium } from '@expo-google-fonts/fraunces'
import { colorsFor } from '@simply-life/ui-tokens'
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { pingPresence } from '../src/lib/presence'
import { useFocusPresence } from '../src/hooks/useFocusPresence'
import { useGamificationStore } from '../src/store/gamificationStore'
import { usePlayStore } from '../src/store/playStore'
import { useLifePledgeStore } from '../src/store/lifePledgeStore'
import { useHabitTrackStore } from '../src/store/habitTrackStore'
import { useActivityStore } from '../src/store/activityStore'
import { useCareExtrasStore } from '../src/store/careExtrasStore'
import { usePrefsStore } from '../src/store/prefsStore'
import { readColorSchemeSync } from '../src/lib/sync/prefs'
import { CelebrationOverlay } from '../src/components/dashboard/CelebrationOverlay'
import { TaskRewardToast } from '../src/components/rewards/TaskRewardToast'
import { TaskEvolveSheet } from '../src/components/kanban/TaskEvolveSheet'
import { ConfirmDialogHost } from '../src/components/ConfirmDialogHost'
import { GlobalSearchModal } from '../src/components/GlobalSearchModal'
import { SpendGuardHost } from '../src/components/finance/SpendGuardHost'
import { usePushBootstrap } from '../src/hooks/usePushBootstrap'
import { useOfflineSync } from '../src/hooks/useOfflineSync'
import { registerServiceWorker } from '../src/lib/webPush'
import { useEloSync } from '../src/hooks/useEloSync'
import { WebTopNav } from '../src/components/layout/WebTopNav'
import { useWorkspace } from '../src/layout/useWorkspace'
import { useMeuMundoStore } from '../src/store/meuMundoStore'
import { CadenceNoticesSync } from '../src/components/CadenceNoticesSync'

// a splash nativa fica até fontes, sessão e preferências carregarem (sem tela de "carregando")
void SplashScreen.preventAutoHideAsync().catch(() => undefined)

/** Telas sem barra lateral: entrada, cadastro e telas de tela cheia */
const NO_SIDEBAR = ['/login', '/setup', '/auth', '/reset-password', '/join', '/parceiro', '/google-callback', '/tokens-preview', '/academia/sessao', '/privacidade', '/termos']

function RootNavigator()
{
  const { mode, colors } = useTheme()
  const hydrate = useAuthStore((s) => s.hydrate)
  const ready = useAuthStore((s) => s.ready)
  const prefsLoaded = usePrefsStore((s) => s.loaded)
  const hydrateXp = useGamificationStore((s) => s.hydrate)
  const hydratePlay = usePlayStore((s) => s.hydrate)
  const hydratePledges = useLifePledgeStore((s) => s.hydrate)
  const hydrateHabits = useHabitTrackStore((s) => s.hydrate)
  const userId = useAuthStore((s) => s.userId)
  const isGuest = useAuthStore((s) => s.isGuest)
  const hydrateActivity = useActivityStore((s) => s.hydrate)
  const hydrateCare = useCareExtrasStore((s) => s.hydrate)
  const markOpen = useActivityStore((s) => s.markOpen)
  usePushBootstrap()
  useOfflineSync()
  const notifyCadence = usePrefsStore((s) => s.prefs.notify_cadence) || 'once'
  // fundo da navegação (atrás das telas e na troca entre elas) nas cores do app, não no cinza padrão
  const navTheme = useMemo(() =>
  {
    const base = mode === 'dark' ? DarkTheme : DefaultTheme
    return {
      ...base,
      colors: { ...base.colors, background: colors.canvas, card: colors.canvas, text: colors.ink, border: colors.hairline, primary: colors.axel },
    }
  }, [mode, colors])
  const pathname = usePathname()
  const { showRail } = useWorkspace()
  // web no computador: a barra lateral fica em todas as telas da conta, não só nas abas
  const withSidebar = Platform.OS === 'web' && showRail && Boolean(userId) && !NO_SIDEBAR.some((p) => pathname.startsWith(p))

  useEffect(() =>
  {
    void hydrate()
    hydrateXp()
    hydratePlay()
    hydratePledges()
    hydrateHabits()
    hydrateActivity()
    void hydrateCare()
    registerServiceWorker()
  }, [hydrate, hydrateXp, hydratePlay, hydratePledges, hydrateHabits, hydrateActivity, hydrateCare])

  useEffect(() =>
  {
    if (!userId) return
    markOpen()
    // voltar ao app num dia novo (app ficou aberto de ontem) também marca a abertura
    const sub = AppState.addEventListener('change', (state) =>
    {
      if (state === 'active') markOpen()
    })
    return () => sub.remove()
  }, [userId, markOpen])

  // Meu Mundo: carrega e reagenda os avisos dos próximos 7 dias a cada abertura
  useEffect(() =>
  {
    if (ready && (userId || isGuest)) void useMeuMundoStore.getState().hydrate()
  }, [ready, userId, isGuest])

  useEffect(() =>
  {
    if (ready && prefsLoaded) void SplashScreen.hideAsync().catch(() => undefined)
  }, [ready, prefsLoaded])

  // Android: barra de navegação do sistema na cor da barra de abas, ícones legíveis no tema
  useEffect(() =>
  {
    if (Platform.OS !== 'android') return
    void NavigationBar.setBackgroundColorAsync(colors.navBg).catch(() => undefined)
    void NavigationBar.setButtonStyleAsync(mode === 'dark' ? 'light' : 'dark').catch(() => undefined)
  }, [mode, colors.navBg])

  // O widget só ganha fundo quando o app redesenha. Abrir o app (ou voltar a ele) faz isso.
  useEffect(() =>
  {
    if (Platform.OS !== 'android') return
    const { refreshHomeWidget } = require('../src/widget/widgetSetup') as typeof import('../src/widget/widgetSetup')
    refreshHomeWidget()
    const sub = AppState.addEventListener('change', (state) =>
    {
      if (state === 'active') refreshHomeWidget()
    })
    return () => sub.remove()
  }, [])

  // elo igual em todos os aparelhos, recorde e cartão público
  useEloSync()

  // foco junto: avisa os amigos (se a pessoa permitiu) enquanto o foco roda
  useFocusPresence()

  useEffect(() =>
  {
    if (!userId || isGuest) return
    void pingPresence()
    const id = setInterval(() => void pingPresence(), 45_000)
    return () => clearInterval(id)
  }, [userId, isGuest])

  if (!ready || !prefsLoaded)
  {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.canvas,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ActivityIndicator color={colors.axel} />
      </View>
    )
  }

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      {Platform.OS !== 'web' && userId && !isGuest && prefsLoaded && notifyCadence && notifyCadence !== 'off' ? (
        <CadenceNoticesSync cadence={notifyCadence} />
      ) : null}
      {/* computador: menu no topo (faixa petróleo com submenus suspensos), no lugar da barra lateral */}
      <View style={{ flex: 1, flexDirection: 'column', backgroundColor: colors.canvas }}>
        {withSidebar ? <WebTopNav /> : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.canvas },
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="login" />
            <Stack.Screen name="tokens-preview" />
            <Stack.Screen name="auth/callback" />
            <Stack.Screen name="google-callback" />
            <Stack.Screen name="reset-password" />
            <Stack.Screen name="join/[code]" />
            <Stack.Screen name="parceiro/[code]" />
            <Stack.Screen name="setup" />
            <Stack.Screen name="perfil" />
            <Stack.Screen name="configuracoes" />
            <Stack.Screen name="axel/historico" />
            <Stack.Screen name="seu-axel" />
            <Stack.Screen name="mais-do-dia" />
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="preferencias" />
            <Stack.Screen
              name="personalizar-inicio"
              options={{ presentation: 'modal', headerShown: false }}
            />
            <Stack.Screen name="inteligencia" />
            <Stack.Screen name="relatorios" />
            <Stack.Screen name="calendario" />
            <Stack.Screen name="anotacoes" />
            <Stack.Screen name="foco" />
            <Stack.Screen
              name="academia/sessao"
              options={{ presentation: 'fullScreenModal', headerShown: false, animation: 'fade' }}
            />
            <Stack.Screen name="ofensiva" />
            <Stack.Screen name="cartas" />
            <Stack.Screen name="metas-vida" />
            <Stack.Screen name="habitos" />
            <Stack.Screen name="rotina-play" />
            <Stack.Screen name="relatorio" />
            <Stack.Screen name="juntos" />
            <Stack.Screen name="colecao" />
            <Stack.Screen name="desbloqueios" />
            <Stack.Screen name="calm/box-breathing" />
            <Stack.Screen name="calm/grounding" />
            <Stack.Screen name="sobrecarga" />
            <Stack.Screen name="lugares" />
            <Stack.Screen name="apoio" />
            <Stack.Screen name="tcc/thought-record" />
            <Stack.Screen name="tcc/behavioral-activation" />
            <Stack.Screen name="tcc/gradual-exposure" />
            <Stack.Screen name="planejar-amanha" />
            <Stack.Screen name="semana" />
            <Stack.Screen name="ritmo" />
            <Stack.Screen name="agenda" />
            <Stack.Screen name="meu-jeito" />
            <Stack.Screen
              name="task/[id]"
              options={{ presentation: 'modal', headerShown: false }}
            />
            <Stack.Screen
              name="pasta/[id]"
              options={{ presentation: 'modal', headerShown: false }}
            />
          </Stack>
        </View>
      </View>
      <CelebrationOverlay />
      <TaskRewardToast />
      <TaskEvolveSheet />
      <ConfirmDialogHost />
      <SpendGuardHost />
      <GlobalSearchModal />
    </NavThemeProvider>
  )
}

export default function RootLayout()
{
  const [fontsLoaded] = useFonts({
    Lexend_400Regular,
    Lexend_500Medium,
    Lexend_600SemiBold,
    Lexend_700Bold,
    Fraunces_500Medium,
  })

  const splash = colorsFor(readColorSchemeSync() ?? 'light')

  if (!fontsLoaded)
  {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: splash.canvas }}>
        <ActivityIndicator color={splash.axel} />
      </View>
    )
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <BottomSheetModalProvider>
      <ThemeProvider>
        <RootNavigator />
      </ThemeProvider>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  )
}
