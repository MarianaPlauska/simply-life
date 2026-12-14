import type { ReactNode } from 'react'
import {
  ScrollView,
  View,
  RefreshControl,
  type ViewProps,
  StyleSheet,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { COMPONENT_SPEC } from '@simply-life/ui-tokens'
import { useTheme } from '../theme/ThemeProvider'
import { useWorkspace } from '../layout/useWorkspace'
import { tabBarScreenPadding } from './chrome'
import { AtmosphereWash } from './AtmosphereWash'

type ScreenProps = ViewProps & {
  scroll?: boolean
  padded?: boolean
  /** Reserva espaço da tab bar flutuante (ignorado no desktop com sidebar) */
  tabBarInset?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  /** Camada de fundo atrás do conteúdo (ex.: fundo do quadro desbloqueado) */
  backdrop?: ReactNode
  /** Cabeçalho que não rola com o conteúdo (título da tela). */
  header?: ReactNode
  /**
   * Abas principais (Início, Tarefas, Saúde, Finanças): o TabShell cuida da largura.
   * Sem isso, no computador a tela vira uma coluna de leitura centrada.
   */
  wide?: boolean
}

/** Coluna das telas avulsas no computador (Perfil, Juntos, Configurações...). */
export const DESKTOP_PAGE_WIDTH = 820
const DESKTOP_PAGE_PAD = 32

export function Screen({
  children,
  scroll,
  padded = true,
  tabBarInset = true,
  refreshing,
  onRefresh,
  backdrop,
  header,
  wide,
  style,
  ...rest
}: ScreenProps)
{
  const { colors } = useTheme()
  const { showRail } = useWorkspace()
  const insets = useSafeAreaInsets()
  const { width: vw } = useWindowDimensions()
  // Desktop com sidebar: sem padding da tab bar mobile
  const useTabPad = tabBarInset && !showRail
  const bottom = useTabPad
    ? tabBarScreenPadding(insets.bottom)
    : Math.max(insets.bottom, 16)
  // Desktop: padding vem do TabShell; Screen só reserva o fundo
  const hPad = showRail
    ? 0
    : vw < 360
      ? COMPONENT_SPEC.Screen.paddingHorizontalNarrow
      : COMPONENT_SPEC.Screen.paddingHorizontal

  // computador, tela avulsa: coluna centrada com margem, em vez de colar nas bordas
  const page = showRail && !wide
    ? {
        width: '100%' as const,
        maxWidth: DESKTOP_PAGE_WIDTH + DESKTOP_PAGE_PAD * 2,
        alignSelf: 'center' as const,
        paddingHorizontal: DESKTOP_PAGE_PAD,
        paddingTop: 24,
      }
    : null

  const pad = padded
    ? {
        paddingHorizontal: hPad,
        paddingBottom: bottom,
        ...(showRail ? { flexGrow: 1 } : null),
        ...page,
      }
    : { paddingBottom: bottom, ...page }

  const refresh =
    onRefresh != null ? (
      <RefreshControl
        refreshing={Boolean(refreshing)}
        onRefresh={onRefresh}
        tintColor={colors.axel}
        colors={[colors.axel]}
      />
    ) : undefined

  const frame = [styles.flex, { backgroundColor: colors.canvas }]

  if (scroll)
  {
    return (
      <View style={frame}>
        <AtmosphereWash />
      {backdrop}
        <SafeAreaView style={[styles.flex, { backgroundColor: 'transparent' }]} edges={['top']}>
          {header ? (
            <View style={{ paddingHorizontal: hPad, backgroundColor: colors.canvas }}>
              {header}
            </View>
          ) : null}
          <ScrollView
            contentContainerStyle={[pad, style]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={refresh}
            {...rest}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    )
  }

  return (
    <View style={frame}>
      <AtmosphereWash />
      {backdrop}
      <SafeAreaView style={[styles.flex, { backgroundColor: 'transparent' }]} edges={['top']}>
        {header ? (
          <View style={{ paddingHorizontal: hPad, backgroundColor: colors.canvas }}>
            {header}
          </View>
        ) : null}
        <View style={[styles.flex, pad, style]} {...rest}>
          {children}
        </View>
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
})
