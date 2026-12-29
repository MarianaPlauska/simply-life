import { useCallback, useState } from 'react'
import {
  View,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  Pressable,
  ScrollView,
} from 'react-native'
import { Redirect, useFocusEffect } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '../src/ui/Icon'
import { BREAKPOINT } from '@simply-life/ui-tokens'
import { Text } from '../src/ui'
import { BrandMark, SunFyWordmark } from '../src/components/BrandMark'
import { LoginBrandPanel } from '../src/components/auth/LoginBrandPanel'
import { LoginProductPreview } from '../src/components/auth/LoginProductPreview'
import { LoginForm, type AuthMode } from '../src/components/auth/LoginForm'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'

const FORM_MAX = 360

/** Login - celular: topo petróleo com a prévia + form; tablet e computador: painel da marca + form */
export default function LoginScreen()
{
  const { colors, space, mode, setMode } = useTheme()
  const insets = useSafeAreaInsets()
  const { width: vw, height: winH } = useWindowDimensions()
  const isDesktop = vw >= BREAKPOINT.desktop
  // tablet em pé ou deitado também ganha o painel lateral
  const isWide = vw >= BREAKPOINT.tablet
  const userId = useAuthStore((s) => s.userId)
  const mfaPending = useAuthStore((s) => s.mfaPendingFactorId)
  const [authMode, setAuthMode] = useState<AuthMode>('login')
  // Termos e Privacidade abrem por cima: a barra de status clara vale só com o login na frente
  const [focused, setFocused] = useState(true)
  useFocusEffect(useCallback(() =>
  {
    setFocused(true)
    return () => setFocused(false)
  }, []))

  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    (window.location.hash.includes('type=recovery') ||
      window.location.search.includes('type=recovery'))
  )
  {
    return <Redirect href="/reset-password" />
  }

  if (userId && !mfaPending) return <Redirect href="/(tabs)" />

  const themeToggle = (
    <Pressable
      onPress={() => setMode(mode === 'dark' ? 'light' : 'dark')}
      accessibilityRole="button"
      accessibilityLabel={mode === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
      hitSlop={6}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'} size={20} color={isWide ? colors.inkMuted : colors.onBrand} />
    </Pressable>
  )

  if (isWide)
  {
    return (
      <View style={{ flex: 1, flexDirection: 'row', minHeight: winH, backgroundColor: colors.canvas }}>
        <View style={{ flex: isDesktop ? 1 : 0.9, minWidth: 340 }}>
          <LoginBrandPanel compact={winH < 820} narrow={!isDesktop} />
        </View>
        <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }}>
          <View style={{ position: 'absolute', top: 16, right: 16, zIndex: 10 }}>{themeToggle}</View>
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'center',
              paddingHorizontal: space.xl,
              paddingVertical: space.xl,
            }}
          >
            <LoginForm mode={authMode} onModeChange={setAuthMode} maxWidth={FORM_MAX} />
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    )
  }

  // a prévia só entra quando sobra altura para o botão Entrar continuar visível
  const alturaPrevia = Math.min(210, winH - insets.top - 660)
  const mostrarPrevia = authMode === 'login' && !mfaPending && alturaPrevia >= 90

  return (
    <View style={{ flex: 1, backgroundColor: colors.brand }}>
      {focused ? <StatusBar style="light" /> : null}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          bounces={false}
          overScrollMode="never"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ flexGrow: 1 }}
        >
          <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 24 }}>
            <View style={{ width: '100%', maxWidth: FORM_MAX, alignSelf: 'center' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <BrandMark size={28} onFill />
                  <SunFyWordmark color={colors.onBrand} style={{ fontSize: 20, lineHeight: 24, letterSpacing: -0.3 }} />
                </View>
                {themeToggle}
              </View>
              <Text
                variant="hero"
                style={{ color: colors.onBrand, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, marginTop: 12, marginBottom: 20 }}
              >
                Seu dia, suas tarefas e sua rotina num lugar só.
              </Text>
              {mostrarPrevia ? (
                <View style={{ height: alturaPrevia, overflow: 'hidden' }}>
                  <LoginProductPreview />
                </View>
              ) : null}
            </View>
          </View>

          <View
            style={{
              flexGrow: 1,
              backgroundColor: colors.canvas,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 24,
              paddingTop: 24,
              paddingBottom: Math.max(insets.bottom, space.lg),
            }}
          >
            <LoginForm mode={authMode} onModeChange={setAuthMode} maxWidth={FORM_MAX} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}
