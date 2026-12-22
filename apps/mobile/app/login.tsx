import { useState } from 'react'
import {
  View,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
  Pressable,
  ScrollView,
} from 'react-native'
import { Redirect } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '../src/ui/Icon'
import { BREAKPOINT } from '@simply-life/ui-tokens'
import { Screen } from '../src/ui'
import { BrandMark, SunFyWordmark } from '../src/components/BrandMark'
import { LoginBrandPanel } from '../src/components/auth/LoginBrandPanel'
import { LoginForm, type AuthMode } from '../src/components/auth/LoginForm'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'

const FORM_MAX = 360

/** Login - celular: marca pequena + form; tablet e computador: painel da marca + form */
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
      <Icon name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.inkMuted} />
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

  return (
    <Screen scroll wide tabBarInset={false} padded={false} style={{ flexGrow: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{
          flexGrow: 1,
          minHeight: winH - insets.top,
          backgroundColor: colors.canvas,
          paddingHorizontal: 24,
          paddingTop: Math.max(insets.top, 8) + 8,
          paddingBottom: Math.max(insets.bottom, space.lg),
        }}
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            maxWidth: FORM_MAX,
            alignSelf: 'center',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <BrandMark size={28} />
            <SunFyWordmark color={colors.ink} style={{ fontSize: 20, lineHeight: 24, letterSpacing: -0.3 }} />
          </View>
          {themeToggle}
        </View>

        <View style={{ flexGrow: 1, justifyContent: 'center', paddingTop: space.xl }}>
          <LoginForm mode={authMode} onModeChange={setAuthMode} maxWidth={FORM_MAX} />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  )
}
